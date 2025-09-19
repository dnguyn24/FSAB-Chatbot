const FirebaseDatabase = require('../database/firebaseDatabase');

/**
 * Calendar service for managing availability and events
 * This service contains the core business logic without Slack dependencies
 */
class CalendarService {
  constructor(googleService) {
    this.db = new FirebaseDatabase();
    this.google = googleService;
  }

  /**
   * Check availability for members in a channel/group
   * @param {string} channelId - Channel/group ID
   * @param {string} userId - User ID requesting the check
   * @param {string} timeRange - Time range parameter (e.g., "2024-01-01 10:00, 2024-01-01 18:00")
   * @returns {Promise<Object>} Availability check results
   */
  async checkAvailability(channelId, userId, timeRange) {
    try {
      console.log(`Checking availability for user ${userId} in channel ${channelId}`);

      // Initialize channel if it doesn't exist
      await this.ensureChannelInitialized(channelId, userId);

      // Check if user is authorized for Google services
      if (!(await this.db.userTokenExists(userId))) {
        const authUrl = await this.google.initiateGoogleAuth(userId);
        return { 
          success: false, 
          message: 'Authorization required',
          authUrl: authUrl
        };
      }

      // Validate time parameter
      if (!timeRange || !timeRange.includes(',')) {
        return {
          success: false,
          message: 'Invalid time format. Please use: "YYYY-MM-DD HH:MM, YYYY-MM-DD HH:MM"'
        };
      }

      // Get all channel members
      const channelMembers = await this.db.getChannelMembers(channelId);
      console.log(`📋 Found ${channelMembers.length} members in channel ${channelId}`);

      const allBusyTimes = [];
      const unauthorizedMembers = [];

      // Collect busy times from all authorized members
      for (const memberId of channelMembers) {
        try {
          if (await this.db.userTokenExists(memberId)) {
            const busyTimes = await this.google.getBusyTimes(memberId, timeRange);
            allBusyTimes.push(...busyTimes);
            console.log(`Got busy times for member ${memberId}: ${busyTimes.length} slots`);
          } else {
            unauthorizedMembers.push(memberId);
          }
        } catch (error) {
          console.error(`Error getting busy times for member ${memberId}:`, error);
          // Continue with other members
        }
      }

      // Calculate free times
      const freeTimes = this.google.getFreeTimes(timeRange, allBusyTimes);
      
      return {
        success: true,
        message: 'Availability check completed',
        data: {
          freeTimes: freeTimes,
          totalMembers: channelMembers.length,
          authorizedMembers: channelMembers.length - unauthorizedMembers.length,
          unauthorizedMembers: unauthorizedMembers,
          timeRange: timeRange
        }
      };

    } catch (error) {
      console.error('Error in checkAvailability:', error);
      return {
        success: false,
        message: 'An error occurred while checking availability',
        error: error.message
      };
    }
  }

  /**
   * Get events from calendars of members in a channel/group
   * @param {string} channelId - Channel/group ID
   * @param {string} userId - User ID requesting the events
   * @param {string} timeRange - Optional time range parameter
   * @returns {Promise<Object>} Events data
   */
  async getEvents(channelId, userId, timeRange) {
    try {
      console.log(`Getting events for user ${userId} in channel ${channelId}`);

      // Initialize channel if it doesn't exist
      await this.ensureChannelInitialized(channelId, userId);

      // Check if user is authorized for Google services
      if (!(await this.db.userTokenExists(userId))) {
        const authUrl = await this.google.initiateGoogleAuth(userId);
        return {
          success: false,
          message: 'Authorization required',
          authUrl: authUrl
        };
      }

      // Get all channel members
      const channelMembers = await this.db.getChannelMembers(channelId);
      console.log(`📋 Getting events from ${channelMembers.length} members' calendars`);

      const allEvents = [];
      const unauthorizedMembers = [];

      // Collect events from all authorized members
      for (const memberId of channelMembers) {
        try {
          if (await this.db.userTokenExists(memberId)) {
            const memberEvents = await this.google.getCalendarEvents(memberId, timeRange);
            // Add member info to each event
            const eventsWithMember = memberEvents.map(event => ({
              ...event,
              memberId: memberId
            }));
            allEvents.push(...eventsWithMember);
            console.log(`Got ${memberEvents.length} events for member ${memberId}`);
          } else {
            unauthorizedMembers.push(memberId);
          }
        } catch (error) {
          console.error(`Error getting events for member ${memberId}:`, error);
          // Continue with other members
        }
      }

      // Sort events by start time
      allEvents.sort((a, b) => new Date(a.start) - new Date(b.start));

      return {
        success: true,
        message: 'Events retrieved successfully',
        events: allEvents,
        data: {
          totalEvents: allEvents.length,
          totalMembers: channelMembers.length,
          authorizedMembers: channelMembers.length - unauthorizedMembers.length,
          unauthorizedMembers: unauthorizedMembers,
          timeRange: timeRange
        }
      };

    } catch (error) {
      console.error('Error in getEvents:', error);
      return {
        success: false,
        message: 'An error occurred while retrieving events',
        error: error.message
      };
    }
  }

  /**
   * Add event to calendars of all members in a channel/group
   * @param {string} channelId - Channel/group ID
   * @param {string} userId - User ID creating the event
   * @param {string} eventDetails - Event details parameter
   * @returns {Promise<Object>} Add event results
   */
  async addEvent(channelId, userId, eventDetails) {
    try {
      console.log(`Adding event for user ${userId} in channel ${channelId}`);

      // Initialize channel if it doesn't exist
      await this.ensureChannelInitialized(channelId, userId);

      // Check if user is authorized for Google services
      if (!(await this.db.userTokenExists(userId))) {
        const authUrl = await this.google.initiateGoogleAuth(userId);
        return {
          success: false,
          message: 'Authorization required',
          authUrl: authUrl
        };
      }

      // Validate event parameter
      if (!eventDetails || eventDetails.split(',').length < 4) {
        return {
          success: false,
          message: 'Invalid event format. Please use: "start_time, end_time, title, description"'
        };
      }

      // Get all channel members
      const channelMembers = await this.db.getChannelMembers(channelId);
      console.log(`📋 Adding event to ${channelMembers.length} members' calendars`);

      const successfulAdds = [];
      const failedAdds = [];
      const unauthorizedMembers = [];

      // Add event to each authorized member's calendar
      for (const memberId of channelMembers) {
        try {
          if (await this.db.userTokenExists(memberId)) {
            const result = await this.google.addEventToCalendar(memberId, eventDetails);
            successfulAdds.push(memberId);
            console.log(`Event added for member ${memberId}`);
          } else {
            unauthorizedMembers.push(memberId);
          }
        } catch (error) {
          console.error(`Failed to add event for member ${memberId}:`, error);
          failedAdds.push(memberId);
        }
      }

      return {
        success: true,
        message: 'Event creation completed',
        data: {
          successful: successfulAdds.length,
          failed: failedAdds.length,
          unauthorized: unauthorizedMembers.length,
          successfulMembers: successfulAdds,
          failedMembers: failedAdds,
          unauthorizedMembers: unauthorizedMembers
        }
      };

    } catch (error) {
      console.error('Error in addEvent:', error);
      return {
        success: false,
        message: 'An error occurred while adding the event',
        error: error.message
      };
    }
  }

  /**
   * Get channel members and their authorization status
   * @param {string} channelId - Channel ID
   * @returns {Promise<Object>} Channel member information
   */
  async getChannelMembers(channelId) {
    try {
      const members = await this.db.getChannelMembers(channelId);
      const memberInfo = [];

      for (const memberId of members) {
        const isAuthorized = await this.db.userTokenExists(memberId);
        memberInfo.push({
          memberId: memberId,
          isAuthorized: isAuthorized
        });
      }

      return {
        success: true,
        data: {
          channelId: channelId,
          totalMembers: members.length,
          members: memberInfo
        }
      };
    } catch (error) {
      console.error('Error getting channel members:', error);
      return {
        success: false,
        message: 'Error retrieving channel members',
        error: error.message
      };
    }
  }

  /**
   * Add a member to a channel
   * @param {string} channelId - Channel ID
   * @param {string} userId - User ID to add
   * @returns {Promise<Object>} Result
   */
  async addMemberToChannel(channelId, userId) {
    try {
      await this.ensureChannelInitialized(channelId, userId);
      return {
        success: true,
        message: 'Member added to channel successfully'
      };
    } catch (error) {
      console.error('Error adding member to channel:', error);
      return {
        success: false,
        message: 'Error adding member to channel',
        error: error.message
      };
    }
  }

  /**
   * Initialize a new channel with users
   * @param {string} channelId - Channel ID
   * @param {Array<string>} userIds - Array of user IDs
   * @returns {Promise<Object>} Result
   */
  async initializeChannel(channelId, userIds = []) {
    try {
      await this.db.initChannel(channelId, userIds);
      return {
        success: true,
        message: 'Channel initialized successfully'
      };
    } catch (error) {
      console.error('Error initializing channel:', error);
      return {
        success: false,
        message: 'Error initializing channel',
        error: error.message
      };
    }
  }

  /**
   * Ensure channel is initialized, create if doesn't exist
   * @param {string} channelId - Channel ID
   * @param {string} userId - User ID to add if channel is created
   */
  async ensureChannelInitialized(channelId, userId) {
    try {
      const channelExists = await this.db.channelExists(channelId);
      
      if (channelExists) {
        // Add member if not already in channel
        await this.db.addMember(channelId, userId);
      } else {
        // Initialize new channel with this user
        await this.db.initChannel(channelId, [userId]);
        console.log(`Initialized new channel ${channelId} with user ${userId}`);
      }
    } catch (error) {
      console.error('Error ensuring channel is initialized:', error);
      throw error;
    }
  }
}

module.exports = CalendarService;