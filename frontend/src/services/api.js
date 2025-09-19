import axios from "axios";

const API_BASE = "http://localhost:3210"; // your backend

// Original chat and events methods
export const sendMessage = async (message) => {
  const res = await axios.post(`${API_BASE}/chat`, { message });
  return res.data;
};

/**
 * Get events from calendars
 * @param {string} channelId - Channel/group ID
 * @param {string} userId - User ID
 * @param {string} timeRange - Optional time range
 * @returns {Promise<Object>} Events data
 */
export const getEvents = async (channelId, userId, timeRange) => {
  const params = { channelId, userId };
  if (timeRange) params.timeRange = timeRange;
  
  const res = await axios.get(`${API_BASE}/api/events`, { params });
  return res.data;
};

// New Calendar/Availability API methods

/**
 * Check availability for a group/channel
 * @param {string} channelId - Channel/group ID
 * @param {string} userId - User ID requesting the check
 * @param {string} timeRange - Time range (e.g., "2024-01-01 10:00, 2024-01-01 18:00")
 * @returns {Promise<Object>} Availability check results
 */
export const checkAvailability = async (channelId, userId, timeRange) => {
  const res = await axios.post(`${API_BASE}/api/availability`, {
    channelId,
    userId,
    timeRange
  });
  return res.data;
};

/**
 * Add event to calendars of all members in a channel
 * @param {string} channelId - Channel/group ID
 * @param {string} userId - User ID creating the event
 * @param {string} eventDetails - Event details (e.g., "start_time, end_time, title, description")
 * @returns {Promise<Object>} Add event results
 */
export const addEvent = async (channelId, userId, eventDetails) => {
  const res = await axios.post(`${API_BASE}/api/events`, {
    channelId,
    userId,
    eventDetails
  });
  return res.data;
};

/**
 * Get channel members and their authorization status
 * @param {string} channelId - Channel ID
 * @returns {Promise<Object>} Channel member information
 */
export const getChannelMembers = async (channelId) => {
  const res = await axios.get(`${API_BASE}/api/channels/${channelId}/members`);
  return res.data;
};

/**
 * Add member to channel
 * @param {string} channelId - Channel ID
 * @param {string} userId - User ID to add
 * @returns {Promise<Object>} Result
 */
export const addMemberToChannel = async (channelId, userId) => {
  const res = await axios.post(`${API_BASE}/api/channels/${channelId}/members`, {
    userId
  });
  return res.data;
};

/**
 * Initialize a new channel
 * @param {string} channelId - Channel ID
 * @param {Array<string>} userIds - Array of user IDs (optional)
 * @returns {Promise<Object>} Result
 */
export const initializeChannel = async (channelId, userIds = []) => {
  const res = await axios.post(`${API_BASE}/api/channels`, {
    channelId,
    userIds
  });
  return res.data;
};

/**
 * Get Google OAuth authorization URL
 * @param {string} userId - User ID
 * @returns {Promise<Object>} Authorization URL
 */
export const getGoogleAuthUrl = async (userId) => {
  const res = await axios.get(`${API_BASE}/api/auth/google/${userId}`);
  return res.data;
};
