const express = require('express');
const router = express.Router();

/**
 * Slack availability slash command route
 * Checks user availability across Google Calendar
 */
router.post('/slack/availability', async (req, res) => {
  try {
    const slackService = req.app.locals.slackService;
    
    const { channel_id, user_id, text: parameter } = req.body;
    
    if (!channel_id || !user_id) {
      return res.status(400).json({ error: 'Missing required parameters' });
    }

    const result = await slackService.checkAvailability(channel_id, user_id, parameter);
    
    res.status(200).json({ 
      message: 'Received a POST request to /slack/availability',
      result 
    });
  } catch (error) {
    console.error('Error in /slack/availability:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * Slack add event slash command route  
 * Adds events to Google Calendar for channel members
 */
router.post('/slack/addevent', async (req, res) => {
  try {
    const slackService = req.app.locals.slackService;
    
    const { channel_id, user_id, text: parameter } = req.body;
    
    if (!channel_id || !user_id) {
      return res.status(400).json({ error: 'Missing required parameters' });
    }

    const result = await slackService.addEvent(channel_id, user_id, parameter);
    
    res.status(200).json({ 
      message: 'Received a POST request to /slack/addevent',
      result 
    });
  } catch (error) {
    console.error('Error in /slack/addevent:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * Slack events endpoint for handling Slack Events API
 */
router.post('/events', (req, res) => {
  try {
    const { challenge, type } = req.body;
    
    // Respond to Slack's URL verification challenge
    if (type === 'url_verification') {
      return res.status(200).send(challenge);
    }
    
    // Handle other event types here if needed
    res.status(200).json({ status: 'OK' });
  } catch (error) {
    console.error('Error in /slack/events:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;