import React, { useState } from 'react';
import {
  checkAvailability,
  addEvent,
  getChannelMembers,
  addMemberToChannel,
  initializeChannel,
  getGoogleAuthUrl
} from '../services/api';

const CalendarManager = () => {
  const [channelId, setChannelId] = useState('');
  const [userId, setUserId] = useState('');
  const [timeRange, setTimeRange] = useState('');
  const [eventDetails, setEventDetails] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleCheckAvailability = async () => {
    if (!channelId || !userId || !timeRange) {
      alert('Please fill in all fields');
      return;
    }

    setLoading(true);
    try {
      const response = await checkAvailability(channelId, userId, timeRange);
      setResult(response);
    } catch (error) {
      setResult({ success: false, message: error.message });
    }
    setLoading(false);
  };

  const handleAddEvent = async () => {
    if (!channelId || !userId || !eventDetails) {
      alert('Please fill in all fields');
      return;
    }

    setLoading(true);
    try {
      const response = await addEvent(channelId, userId, eventDetails);
      setResult(response);
    } catch (error) {
      setResult({ success: false, message: error.message });
    }
    setLoading(false);
  };

  const handleGetChannelMembers = async () => {
    if (!channelId) {
      alert('Please enter a channel ID');
      return;
    }

    setLoading(true);
    try {
      const response = await getChannelMembers(channelId);
      setResult(response);
    } catch (error) {
      setResult({ success: false, message: error.message });
    }
    setLoading(false);
  };

  const handleGetAuthUrl = async () => {
    if (!userId) {
      alert('Please enter a user ID');
      return;
    }

    setLoading(true);
    try {
      const response = await getGoogleAuthUrl(userId);
      setResult(response);
      if (response.success && response.authUrl) {
        // Open auth URL in new window
        window.open(response.authUrl, '_blank');
      }
    } catch (error) {
      setResult({ success: false, message: error.message });
    }
    setLoading(false);
  };

  return (
    <div style={{ padding: '20px', maxWidth: '800px', margin: '0 auto' }}>
      <h2>Calendar Manager</h2>
      
      <div style={{ marginBottom: '20px' }}>
        <h3>Basic Information</h3>
        <div style={{ marginBottom: '10px' }}>
          <label>Channel ID: </label>
          <input
            type="text"
            value={channelId}
            onChange={(e) => setChannelId(e.target.value)}
            placeholder="e.g., team-calendar"
            style={{ marginLeft: '10px', padding: '5px', width: '200px' }}
          />
        </div>
        
        <div style={{ marginBottom: '10px' }}>
          <label>User ID: </label>
          <input
            type="text"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            placeholder="e.g., user123"
            style={{ marginLeft: '10px', padding: '5px', width: '200px' }}
          />
        </div>
      </div>

      <div style={{ marginBottom: '20px' }}>
        <h3>Check Availability</h3>
        <div style={{ marginBottom: '10px' }}>
          <label>Time Range: </label>
          <input
            type="text"
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value)}
            placeholder="2024-01-01 10:00, 2024-01-01 18:00"
            style={{ marginLeft: '10px', padding: '5px', width: '300px' }}
          />
        </div>
        <button 
          onClick={handleCheckAvailability} 
          disabled={loading}
          style={{ padding: '10px 20px', marginRight: '10px' }}
        >
          Check Availability
        </button>
      </div>

      <div style={{ marginBottom: '20px' }}>
        <h3>Add Event</h3>
        <div style={{ marginBottom: '10px' }}>
          <label>Event Details: </label>
          <input
            type="text"
            value={eventDetails}
            onChange={(e) => setEventDetails(e.target.value)}
            placeholder="2024-01-01 14:00, 2024-01-01 15:00, Meeting Title, Meeting Description"
            style={{ marginLeft: '10px', padding: '5px', width: '400px' }}
          />
        </div>
        <button 
          onClick={handleAddEvent} 
          disabled={loading}
          style={{ padding: '10px 20px', marginRight: '10px' }}
        >
          Add Event
        </button>
      </div>

      <div style={{ marginBottom: '20px' }}>
        <h3>Other Actions</h3>
        <button 
          onClick={handleGetChannelMembers} 
          disabled={loading}
          style={{ padding: '10px 20px', marginRight: '10px' }}
        >
          Get Channel Members
        </button>
        <button 
          onClick={handleGetAuthUrl} 
          disabled={loading}
          style={{ padding: '10px 20px', marginRight: '10px' }}
        >
          Get Google Auth URL
        </button>
      </div>

      {loading && <div>Loading...</div>}

      {result && (
        <div style={{ 
          marginTop: '20px', 
          padding: '15px', 
          backgroundColor: result.success ? '#d4edda' : '#f8d7da',
          border: `1px solid ${result.success ? '#c3e6cb' : '#f5c6cb'}`,
          borderRadius: '5px'
        }}>
          <h4>Result:</h4>
          <pre style={{ whiteSpace: 'pre-wrap' }}>
            {JSON.stringify(result, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
};

export default CalendarManager;