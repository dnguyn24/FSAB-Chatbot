require('dotenv').config();

/**
 * Configuration object containing all environment variables and constants
 */
class Config {
  constructor() {
    // Slack configuration
    this.SLACK_TOKEN = process.env.SLACK_TOKEN;
    this.SIGNING_SECRET = process.env.SIGNING_SECRET;
    
    // Domain configuration
    this.STATIC_DOMAIN = process.env.STATIC_DOMAIN;
    
    // Firebase configuration
    this.FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID;
    this.FIREBASE_PRIVATE_KEY = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');
    this.FIREBASE_CLIENT_EMAIL = process.env.FIREBASE_CLIENT_EMAIL;
    
    // Google OAuth configuration  
    this.GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
    this.GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
    this.GOOGLE_REDIRECT_URI = `${this.STATIC_DOMAIN}oauth2callback`;
    
    // Google Calendar API scopes
    this.SCOPES = [
      'https://www.googleapis.com/auth/calendar.freebusy',
      'https://www.googleapis.com/auth/calendar.events'
    ];
    
    // Validate required environment variables
    this.validateConfig();
  }

  validateConfig() {
    const requiredVars = [
      'SLACK_TOKEN',
      'SIGNING_SECRET', 
      'STATIC_DOMAIN',
      'FIREBASE_PROJECT_ID',
      'FIREBASE_PRIVATE_KEY',
      'FIREBASE_CLIENT_EMAIL',
      'GOOGLE_CLIENT_ID',
      'GOOGLE_CLIENT_SECRET'
    ];

    const missing = requiredVars.filter(varName => !this[varName]);
    
    if (missing.length > 0) {
      throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
    }
  }

  // Firebase Admin SDK configuration
  getFirebaseConfig() {
    return {
      type: 'service_account',
      project_id: this.FIREBASE_PROJECT_ID,
      private_key: this.FIREBASE_PRIVATE_KEY,
      client_email: this.FIREBASE_CLIENT_EMAIL,
    };
  }

  // Google OAuth client configuration
  getGoogleOAuthConfig() {
    return {
      client_id: this.GOOGLE_CLIENT_ID,
      client_secret: this.GOOGLE_CLIENT_SECRET,
      redirect_uris: [this.GOOGLE_REDIRECT_URI]
    };
  }
}

module.exports = new Config();