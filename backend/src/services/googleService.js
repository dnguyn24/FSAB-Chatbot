const { google } = require('googleapis');
const { OAuth2Client } = require('google-auth-library');
const moment = require('moment-timezone');
const crypto = require('crypto');

const config = require('../config/config');
const FirebaseDatabase = require('../database/firebaseDatabase');

class GoogleService {
  constructor() {
    this.oauthStates = new Map(); // Store OAuth states temporarily
    this.db = new FirebaseDatabase();
    this.oauth2Client = new OAuth2Client(
      config.GOOGLE_CLIENT_ID,
      config.GOOGLE_CLIENT_SECRET,
      config.GOOGLE_REDIRECT_URI
    );
  }

  /**
   * Initiate Google Calendar authorization flow
   * @param {string} userId - User ID from Slack
   * @returns {Promise<string>} Authorization URL or success message
   */
  async initiateGoogleAuth(userId) {
    try {
      // Check if user already has valid credentials
      if (await this.db.userTokenExists(userId)) {
        const credentials = await this.getUserCredentials(userId);
        if (credentials && !this.isTokenExpired(credentials)) {
          return 'You are already authorized for Google Calendar!';
        }
      }

      // Generate a secure random state
      const state = crypto.randomBytes(32).toString('hex');
      
      // Store state temporarily (expires in 10 minutes)
      this.oauthStates.set(state, {
        userId: userId,
        timestamp: Date.now()
      });

      // Clean up expired states
      this.cleanupExpiredStates();

      // Generate authorization URL
      const authUrl = this.oauth2Client.generateAuthUrl({
        access_type: 'offline',
        prompt: 'consent',
        scope: config.SCOPES,
        state: state,
        include_granted_scopes: true
      });

      return 'Please authorize your Google Calendar: ${authUrl}';
    } catch (error) {
      console.error('Error initiating Google auth:', error);
      throw new Error('Failed to initiate Google authorization');
    }
  }

  /**
   * Handle OAuth2 callback and store credentials
   * @param {string} state - OAuth state parameter
   * @param {string} authorizationResponse - Full authorization response URL
   * @returns {Promise<Object>} Success/failure result
   */
  async handleOAuthCallback(state, authorizationResponse) {
    try {
      // Validate state parameter
      const stateData = this.oauthStates.get(state);
      if (!stateData) {
        return {
          success: false,
          message: 'Invalid or expired state parameter'
        };
      }

      const { userId } = stateData;

      // Extract authorization code from URL
      const url = new URL(`http://localhost${authorizationResponse}`);
      const code = url.searchParams.get('code');
      
      if (!code) {
        return {
          success: false,
          message: 'Authorization code not found'
        };
      }

      // Exchange code for tokens
      const { tokens } = await this.oauth2Client.getToken(code);
      
      // Store credentials in Firebase
      await this.db.initUserCollection(userId, JSON.stringify(tokens));
      
      // Clean up state
      this.oauthStates.delete(state);

      console.log('OAuth completed for user ${userId}');

      return {
        success: true,
        message: 'Authorization successful'
      };
    } catch (error) {
      console.error('Error in OAuth callback:', error);
      return {
        success: false,
        message: 'Failed to complete authorization'
      };
    }
  }

  /**
   * Get user credentials from database
   * @param {string} userId - User ID
   * @returns {Promise<Object|null>} User credentials or null
   */
  async getUserCredentials(userId) {
    try {
      const tokenString = await this.db.getUserToken(userId);
      if (!tokenString) {
        return null;
      }

      const tokens = JSON.parse(tokenString);
      this.oauth2Client.setCredentials(tokens);
      
      return tokens;
    } catch (error) {
      console.error('Error getting credentials for user ${userId}:', error);
      return null;
    }
  }

  /**
   * Check if token is expired
   * @param {Object} credentials - Token credentials
   * @returns {boolean} True if expired
   */
  isTokenExpired(credentials) {
    if (!credentials.expiry_date) {
      return false;
    }
    return Date.now() >= credentials.expiry_date;
  }

  /**
   * Refresh expired token
   * @param {string} userId - User ID
   * @returns {Promise<boolean>} True if refresh successful
   */
  async refreshToken(userId) {
    try {
      const credentials = await this.getUserCredentials(userId);
      if (!credentials || !credentials.refresh_token) {
        return false;
      }

      this.oauth2Client.setCredentials(credentials);
      const { credentials: newCredentials } = await this.oauth2Client.refreshAccessToken();
      
      // Update stored credentials
      await this.db.updateUserToken(userId, JSON.stringify(newCredentials));

      console.log('Token refreshed for user ${userId}');
      return true;
    } catch (error) {
      console.error('Error refreshing token for user ${userId}:', error);
      return false;
    }
  }

  /**
   * Get busy times from Google Calendar
   * @param {string} userId - User ID
   * @param {string} timeSlot - Time range (start,end format)
   * @returns {Promise<Array>} Array of busy time slots
   */
  async getBusyTimes(userId, timeSlot) {
    try {
      if (!timeSlot || !timeSlot.includes(',')) {
        throw new Error('Invalid time slot format. Expected: "start,end"');
      }

      const [start, end] = timeSlot.split(',');
      const timezone = 'America/New_York';

      // Parse and localize times
      const startTime = moment.tz(start.trim(), timezone);
      const endTime = moment.tz(end.trim(), timezone);

      if (!startTime.isValid() || !endTime.isValid()) {
        throw new Error('Invalid date format in time slot');
      }

      // Get user credentials
      const credentials = await this.getUserCredentials(userId);
      if (!credentials) {
        throw new Error('User not authorized');
      }

      // Check if token needs refresh
      if (this.isTokenExpired(credentials)) {
        const refreshed = await this.refreshToken(userId);
        if (!refreshed) {
          throw new Error('Failed to refresh token');
        }
        // Get updated credentials
        const newCredentials = await this.getUserCredentials(userId);
        this.oauth2Client.setCredentials(newCredentials);
      }

      // Build Calendar API client
      const calendar = google.calendar({ version: 'v3', auth: this.oauth2Client });

      // Query free/busy information
      const freeBusyRequest = {
        timeMin: startTime.toISOString(),
        timeMax: endTime.toISOString(),
        timeZone: timezone,
        items: [{ id: 'primary' }]
      };

      const response = await calendar.freebusy.query({
        requestBody: freeBusyRequest
      });

      const busyTimes = response.data.calendars?.primary?.busy || [];
      console.log('Retrieved ${busyTimes.length} busy slots for user ${userId}');
      
      return busyTimes;
    } catch (error) {
      console.error('Error getting busy times for user ${userId}:', error);
      throw error;
    }
  }

  /**
   * Calculate free times from busy times
   * @param {string} timeSlot - Overall time range
   * @param {Array} busyTimes - Array of busy time objects
   * @returns {Array} Array of free time slots
   */
  getFreeTimes(timeSlot, busyTimes) {
    try {
      const [start, end] = timeSlot.split(',');
      const timezone = 'America/New_York';

      const mainStart = moment.tz(start.trim(), timezone);
      const mainEnd = moment.tz(end.trim(), timezone);

      // Convert busy times to moments and sort
      const busySlots = busyTimes
        .map(slot => ({
          start: moment.tz(slot.start, timezone),
          end: moment.tz(slot.end, timezone)
        }))
        .sort((a, b) => a.start.valueOf() - b.start.valueOf());

      const freeTimes = [];
      let currentStart = mainStart;

      for (const busySlot of busySlots) {
        // If there's a gap before this busy slot
        if (currentStart.isBefore(busySlot.start)) {
          freeTimes.push({
            start: currentStart.toISOString(),
            end: busySlot.start.toISOString()
          });
        }
        // Move current start to after this busy slot
        currentStart = moment.max(currentStart, busySlot.end);
      }

      // Add final free time if there's time left
      if (currentStart.isBefore(mainEnd)) {
        freeTimes.push({
          start: currentStart.toISOString(),
          end: mainEnd.toISOString()
        });
      }

      return freeTimes;
    } catch (error) {
      console.error('Error calculating free times:', error);
      throw error;
    }
  }

  /**
   * Get calendar events from Google Calendar
   * @param {string} userId - User ID
   * @param {string} timeRange - Optional time range (start,end format)
   * @returns {Promise<Array>} Array of calendar events
   */
  async getCalendarEvents(userId, timeRange) {
    try {
      // Get user credentials
      const credentials = await this.getUserCredentials(userId);
      if (!credentials) {
        throw new Error('User not authorized');
      }

      // Check if token needs refresh
      if (this.isTokenExpired(credentials)) {
        const refreshed = await this.refreshToken(userId);
        if (!refreshed) {
          throw new Error('Failed to refresh token');
        }
        const newCredentials = await this.getUserCredentials(userId);
        this.oauth2Client.setCredentials(newCredentials);
      }

      // Build Calendar API client
      const calendar = google.calendar({ version: 'v3', auth: this.oauth2Client });

      // Set up query parameters
      const queryParams = {
        calendarId: 'primary',
        orderBy: 'startTime',
        singleEvents: true,
        maxResults: 100
      };

      // Add time range if provided
      if (timeRange && timeRange.includes(',')) {
        const [start, end] = timeRange.split(',');
        const timezone = 'America/New_York';
        
        const startTime = moment.tz(start.trim(), timezone);
        const endTime = moment.tz(end.trim(), timezone);

        if (startTime.isValid() && endTime.isValid()) {
          queryParams.timeMin = startTime.toISOString();
          queryParams.timeMax = endTime.toISOString();
        }
      } else {
        // Default to next 30 days if no time range specified
        const now = new Date();
        const futureDate = new Date(now.getTime() + (30 * 24 * 60 * 60 * 1000));
        queryParams.timeMin = now.toISOString();
        queryParams.timeMax = futureDate.toISOString();
      }

      // Get events
      const response = await calendar.events.list(queryParams);
      const events = response.data.items || [];

      // Transform events to consistent format
      const formattedEvents = events.map(event => ({
        id: event.id,
        title: event.summary || 'No title',
        description: event.description || '',
        start: event.start?.dateTime || event.start?.date,
        end: event.end?.dateTime || event.end?.date,
        location: event.location || '',
        status: event.status,
        created: event.created,
        updated: event.updated
      }));

      console.log(`Retrieved ${formattedEvents.length} events for user ${userId}`);
      return formattedEvents;
    } catch (error) {
      console.error(`Error getting calendar events for user ${userId}:`, error);
      throw error;
    }
  }

  /**
   * Add event to Google Calendar
   * @param {string} userId - User ID
   * @param {string} eventString - Event details (start,end,title,description)
   * @returns {Promise<string>} Success message
   */
  async addEventToCalendar(userId, eventString) {
    try {
      if (!eventString || eventString.split(',').length < 4) {
        throw new Error('Invalid event format. Expected: "start,end,title,description"');
      }

      const [start, end, title, description] = eventString.split(',');
      const timezone = 'America/New_York';

      // Parse times
      const startTime = moment.tz(start.trim(), timezone);
      const endTime = moment.tz(end.trim(), timezone);

      if (!startTime.isValid() || !endTime.isValid()) {
        throw new Error('Invalid date format in event');
      }

      // Get user credentials
      const credentials = await this.getUserCredentials(userId);
      if (!credentials) {
        throw new Error('User not authorized');
      }

      // Check if token needs refresh
      if (this.isTokenExpired(credentials)) {
        const refreshed = await this.refreshToken(userId);
        if (!refreshed) {
          throw new Error('Failed to refresh token');
        }
        const newCredentials = await this.getUserCredentials(userId);
        this.oauth2Client.setCredentials(newCredentials);
      }

      // Build Calendar API client
      const calendar = google.calendar({ version: 'v3', auth: this.oauth2Client });

      // Create event object
      const event = {
        summary: title.trim(),
        description: description.trim(),
        start: {
          dateTime: startTime.toISOString(),
          timeZone: timezone
        },
        end: {
          dateTime: endTime.toISOString(),
          timeZone: timezone
        }
      };

      // Insert event
      await calendar.events.insert({
        calendarId: 'primary',
        resource: event,
        sendUpdates: 'all'
      });

      console.log('Event created for user ${userId}: ${title}');
      return `Event "${title.trim()}" created successfully!`;
    } catch (error) {
      console.error('Error adding event for user ${userId}:', error);
      throw new Error(`Failed to create event: ${error.message}`);
    }
  }

  /**
   * Clean up expired OAuth states (older than 10 minutes)
   */
  cleanupExpiredStates() {
    const now = Date.now();
    const tenMinutes = 10 * 60 * 1000;

    for (const [state, data] of this.oauthStates.entries()) {
      if (now - data.timestamp > tenMinutes) {
        this.oauthStates.delete(state);
      }
    }
  }
}

module.exports = GoogleService;