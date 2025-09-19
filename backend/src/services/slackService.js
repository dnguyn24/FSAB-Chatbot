const { WebClient } = require('@slack/web-api');
const config = require('../config/config');
const CalendarService = require('./calendarService');

class SlackService {
  constructor(googleService) {
    this.client = new WebClient(config.SLACK_TOKEN);
    this.calendar = new CalendarService(googleService);
  }

  /**
   * Handle availability check slash command
   * @param {string} channelId - Slack channel ID
   * @param {string} userId - Slack user ID
   * @param {string} parameter - Time range parameter
   * @returns {Promise<Object>} Result object
   */
  async checkAvailability(channelId, userId, parameter) {
    try {
      // Use the calendar service to do the actual work
      const result = await this.calendar.checkAvailability(channelId, userId, parameter);
      
      if (!result.success) {
        // Handle authorization required
        if (result.authUrl) {
          await this.postEphemeralMessage(channelId, userId, result.authUrl);
        } else {
          await this.postEphemeralMessage(channelId, userId, result.message);
        }
        return { message: result.message };
      }

      // Display results in Slack
      const { freeTimes, unauthorizedMembers } = result.data;
      
      // Notify about unauthorized members
      if (unauthorizedMembers.length > 0) {
        const memberMentions = unauthorizedMembers.map(id => `<@${id}>`).join(', ');
        await this.postEphemeralMessage(
          channelId,
          userId,
          `The following members need to authorize their Google Calendar: ${memberMentions}`
        );
      }

      if (freeTimes.length === 0) {
        await this.postEphemeralMessage(
          channelId,
          userId,
          'No free time slots found for the specified period.'
        );
      } else {
        await this.postEphemeralMessage(
          channelId,
          userId,
          `Found ${freeTimes.length} available time slots:`
        );

        // Post each free time slot
        for (const freeTime of freeTimes) {
          const startTime = new Date(freeTime.start).toLocaleString('en-US', {
            timeZone: 'America/New_York',
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            hour12: true
          });
          const endTime = new Date(freeTime.end).toLocaleString('en-US', {
            timeZone: 'America/New_York',
            hour: 'numeric',
            minute: '2-digit',
            hour12: true
          });

          await this.postEphemeralMessage(
            channelId,
            userId,
            `Available: ${startTime} - ${endTime}`
          );
        }
      }

      return { 
        message: 'Availability check completed',
        freeTimes: freeTimes.length,
        unauthorizedMembers: unauthorizedMembers.length
      };

    } catch (error) {
      console.error('Error in checkAvailability:', error);
      await this.postEphemeralMessage(
        channelId,
        userId,
        'An error occurred while checking availability. Please try again.'
      );
      throw error;
    }
  }

  /**
   * Handle add event slash command
   * @param {string} channelId - Slack channel ID
   * @param {string} userId - Slack user ID  
   * @param {string} parameter - Event details parameter
   * @returns {Promise<Object>} Result object
   */
  async addEvent(channelId, userId, parameter) {
    try {
      // Use the calendar service to do the actual work
      const result = await this.calendar.addEvent(channelId, userId, parameter);
      
      if (!result.success) {
        // Handle authorization required
        if (result.authUrl) {
          await this.postEphemeralMessage(channelId, userId, result.authUrl);
        } else {
          await this.postEphemeralMessage(channelId, userId, result.message);
        }
        return { message: result.message };
      }

      // Display results in Slack
      const { successful, failed, unauthorized, unauthorizedMembers } = result.data;
      
      // Prepare results message
      let resultMessage = '';
      
      if (successful > 0) {
        resultMessage += `Event successfully added to ${successful} calendar(s)`;
      }
      
      if (failed > 0) {
        resultMessage += `\nFailed to add event for ${failed} member(s)`;
      }
      
      if (unauthorized > 0 && unauthorizedMembers.length > 0) {
        const memberMentions = unauthorizedMembers.map(id => `<@${id}>`).join(', ');
        resultMessage += `\nThe following members need to authorize their Google Calendar: ${memberMentions}`;
      }

      await this.postEphemeralMessage(channelId, userId, resultMessage || 'Event processing completed');

      return {
        message: 'Add event completed',
        successful: successful,
        failed: failed,
        unauthorized: unauthorized
      };

    } catch (error) {
      console.error('Error in addEvent:', error);
      await this.postEphemeralMessage(
        channelId,
        userId,
        'An error occurred while adding the event. Please try again.'
      );
      throw error;
    }
  }



  /**
   * Post ephemeral message to Slack (only visible to specific user)
   * @param {string} channelId - Slack channel ID
   * @param {string} userId - User ID who will see the message
   * @param {string} text - Message text
   */
  async postEphemeralMessage(channelId, userId, text) {
    try {
      await this.client.chat.postEphemeral({
        channel: channelId,
        user: userId,
        text: text
      });
      console.log('Ephemeral message sent to user ${userId} in channel ${channelId}');
    } catch (error) {
      console.error('Error posting ephemeral message:', error);
      // Don't throw error for messaging failures to avoid breaking main functionality
    }
  }

  /**
   * Post regular message to Slack channel (visible to all)
   * @param {string} channelId - Slack channel ID
   * @param {string} text - Message text
   */
  async postMessage(channelId, text) {
    try {
      await this.client.chat.postMessage({
        channel: channelId,
        text: text
      });
      console.log('Message sent to channel ${channelId}');
    } catch (error) {
      console.error('Error posting message:', error);
      throw error;
    }
  }

  /**
   * Get information about a Slack channel
   * @param {string} channelId - Slack channel ID
   * @returns {Promise<Object>} Channel information
   */
  async getChannelInfo(channelId) {
    try {
      const result = await this.client.conversations.info({
        channel: channelId
      });
      return result.channel;
    } catch (error) {
      console.error('Error getting channel info for ${channelId}:', error);
      throw error;
    }
  }

  /**
   * Get list of members in a Slack channel
   * @param {string} channelId - Slack channel ID
   * @returns {Promise<Array>} Array of member IDs
   */
  async getSlackChannelMembers(channelId) {
    try {
      const result = await this.client.conversations.members({
        channel: channelId
      });
      return result.members;
    } catch (error) {
      console.error('Error getting Slack channel members for ${channelId}:', error);
      throw error;
    }
  }
}

module.exports = SlackService;