const express = require('express');
const router = express.Router();

/**
 * OAuth2 callback route for Google Calendar authorization
 * Completes the Google OAuth flow and stores user credentials
 */
router.get('/oauth2callback', async (req, res) => {
  try {
    const googleService = req.app.locals.googleService;
    
    const { state, code, error } = req.query;
    
    // Handle OAuth errors
    if (error) {
      console.error('OAuth error:', error);
      return res.status(400).send('error: ' + error);
    }
    
    // Validate required parameters
    if (!state || !code) {
      return res.status(400).send('invalid_request: Missing state or code parameter');
    }

    const authorizationResponse = req.url;
    const result = await googleService.handleOAuthCallback(state, authorizationResponse);
    
    if (result.success) {
      res.status(200).send('success');
    } else {
      res.status(400).send('Authorization failed: ' + result.message);
    }
  } catch (error) {
    console.error('Error in OAuth callback:', error);
    res.status(500).send('server error: Internal server error');
  }
});

/**
 * Test route for OAuth flow (development only)
 */
router.get('/test-auth/:userId', async (req, res) => {
  try {
    // Only allow in development environment
    if (process.env.NODE_ENV === 'production') {
      return res.status(404).json({ error: 'Route not found' });
    }
    
    const googleService = req.app.locals.googleService;
    const { userId } = req.params;
    
    const authUrl = await googleService.initiateGoogleAuth(userId);
    
    if (authUrl.startsWith('http')) {
      res.redirect(authUrl);
    } else {
      res.json({ message: authUrl });
    }
  } catch (error) {
    console.error('Error in test-auth:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;