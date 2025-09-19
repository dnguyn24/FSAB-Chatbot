const express = require('express');
const router = express.Router();

/**
 * Check availability for a group/channel
 * POST /api/availability
 * Body: { channelId, userId, timeRange }
 */
router.post('/availability', async (req, res) => {
  try {
    const calendarService = req.app.locals.calendarService;
    
    const { channelId, userId, timeRange } = req.body;
    
    if (!channelId || !userId || !timeRange) {
      return res.status(400).json({ 
        success: false,
        message: 'Missing required parameters: channelId, userId, and timeRange are required' 
      });
    }

    const result = await calendarService.checkAvailability(channelId, userId, timeRange);
    
    if (result.success) {
      res.status(200).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Error in /api/availability:', error);
    res.status(500).json({ 
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
});

/**
 * Get events from calendars
 * GET /api/events
 * Query params: channelId, userId, timeRange (optional)
 */
router.get('/events', async (req, res) => {
  try {
    const calendarService = req.app.locals.calendarService;
    
    const { channelId, userId, timeRange } = req.query;
    
    if (!channelId || !userId) {
      return res.status(400).json({ 
        success: false,
        message: 'Missing required parameters: channelId and userId are required' 
      });
    }

    const result = await calendarService.getEvents(channelId, userId, timeRange);
    
    if (result.success) {
      res.status(200).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Error in GET /api/events:', error);
    res.status(500).json({ 
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
});

/**
 * Add event to calendars
 * POST /api/events
 * Body: { channelId, userId, eventDetails }
 */
router.post('/events', async (req, res) => {
  try {
    const calendarService = req.app.locals.calendarService;
    
    const { channelId, userId, eventDetails } = req.body;
    
    if (!channelId || !userId || !eventDetails) {
      return res.status(400).json({ 
        success: false,
        message: 'Missing required parameters: channelId, userId, and eventDetails are required' 
      });
    }

    const result = await calendarService.addEvent(channelId, userId, eventDetails);
    
    if (result.success) {
      res.status(200).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Error in /api/events:', error);
    res.status(500).json({ 
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
});

/**
 * Get channel members and their authorization status
 * GET /api/channels/:channelId/members
 */
router.get('/channels/:channelId/members', async (req, res) => {
  try {
    const calendarService = req.app.locals.calendarService;
    
    const { channelId } = req.params;
    
    if (!channelId) {
      return res.status(400).json({ 
        success: false,
        message: 'Channel ID is required' 
      });
    }

    const result = await calendarService.getChannelMembers(channelId);
    
    if (result.success) {
      res.status(200).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Error in /api/channels/:channelId/members:', error);
    res.status(500).json({ 
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
});

/**
 * Add member to channel
 * POST /api/channels/:channelId/members
 * Body: { userId }
 */
router.post('/channels/:channelId/members', async (req, res) => {
  try {
    const calendarService = req.app.locals.calendarService;
    
    const { channelId } = req.params;
    const { userId } = req.body;
    
    if (!channelId || !userId) {
      return res.status(400).json({ 
        success: false,
        message: 'Channel ID and user ID are required' 
      });
    }

    const result = await calendarService.addMemberToChannel(channelId, userId);
    
    if (result.success) {
      res.status(200).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Error in /api/channels/:channelId/members:', error);
    res.status(500).json({ 
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
});

/**
 * Initialize a new channel
 * POST /api/channels
 * Body: { channelId, userIds }
 */
router.post('/channels', async (req, res) => {
  try {
    const calendarService = req.app.locals.calendarService;
    
    const { channelId, userIds = [] } = req.body;
    
    if (!channelId) {
      return res.status(400).json({ 
        success: false,
        message: 'Channel ID is required' 
      });
    }

    const result = await calendarService.initializeChannel(channelId, userIds);
    
    if (result.success) {
      res.status(201).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Error in /api/channels:', error);
    res.status(500).json({ 
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
});

/**
 * Get Google OAuth authorization URL
 * GET /api/auth/google/:userId
 */
router.get('/auth/google/:userId', async (req, res) => {
  try {
    const googleService = req.app.locals.googleService;
    
    const { userId } = req.params;
    
    if (!userId) {
      return res.status(400).json({ 
        success: false,
        message: 'User ID is required' 
      });
    }

    const authUrl = await googleService.initiateGoogleAuth(userId);
    
    res.status(200).json({ 
      success: true,
      authUrl: authUrl,
      message: 'Authorization URL generated successfully'
    });
  } catch (error) {
    console.error('Error in /api/auth/google/:userId:', error);
    res.status(500).json({ 
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
});

module.exports = router;