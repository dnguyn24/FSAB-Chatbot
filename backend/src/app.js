const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const config = require('./config/config');
const slackRoutes = require('./routes/slackRoutes');
const oauthRoutes = require('./routes/oauthRoutes');
const apiRoutes = require('./routes/apiRoutes');
const GoogleService = require('./services/googleService');
const SlackService = require('./services/slackService');
const CalendarService = require('./services/calendarService');

class App {
  constructor() {
    this.app = express();
    this.port = process.env.PORT || 3210;
    
    this.initializeMiddleware();
    this.initializeServices();
    this.initializeRoutes();
    this.initializeErrorHandling();
  }

  initializeMiddleware() {
    // Security middleware
    this.app.use(helmet());
    this.app.use(cors());
    
    // Rate limiting
    const limiter = rateLimit({
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 100, // limit each IP to 100 requests per windowMs
      message: 'Too many requests from this IP, please try again later.',
    });
    this.app.use('/slack/', limiter);

    // Logging
    this.app.use(morgan('combined'));
    
    // Body parsing middleware
    this.app.use(express.json());
    this.app.use(express.urlencoded({ extended: true }));
  }

  initializeServices() {
    // Initialize services
    this.googleService = new GoogleService();
    this.slackService = new SlackService(this.googleService);
    this.calendarService = new CalendarService(this.googleService);
    
    // Make services available to routes
    this.app.locals.googleService = this.googleService;
    this.app.locals.slackService = this.slackService;
    this.app.locals.calendarService = this.calendarService;
  }

  initializeRoutes() {
    // Health check endpoint


    // API routes
    this.app.use('/slack', slackRoutes);
    this.app.use('/api', apiRoutes);
    this.app.use('/', oauthRoutes);

    // 404 handler
    this.app.use('*', (req, res) => {
      res.status(404).json({ error: 'Route not found' });
    });
  }

  initializeErrorHandling() {
    // Global error handler
    this.app.use((err, req, res, next) => {
      console.error('Error:', err);
      
      // Don't leak error details in production
      const isDevelopment = process.env.NODE_ENV === 'development';
      const error = isDevelopment ? err.message : 'Internal server error';
      
      res.status(err.status || 500).json({ 
        error,
        ...(isDevelopment && { stack: err.stack })
      });
    });
  }

  listen() {
    this.app.listen(this.port, '0.0.0.0', () => {
      console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
    });
  }
}

// Create and start the application
const application = new App();
application.listen();

module.exports = App;