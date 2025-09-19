import { useEffect, useState } from "react";
import { getEvents } from "../services/api";

export default function Calendar({ channelId, userId }) {
  const [events, setEvents] = useState([]);

  useEffect(() => {
    // Only fetch events if we have the required parameters
    if (channelId && userId) {
      getEvents(channelId, userId)
        .then((response) => {
          // Handle the API response format
          if (response.success && response.events) {
            setEvents(response.events);
          } else {
            setEvents([]);
          }
        })
        .catch((error) => {
          console.error('Error fetching events:', error);
          setEvents([]);
        });
    }
  }, [channelId, userId]);

  return (
    <div className="calendar-view">
      <h2>Upcoming Events</h2>
      <ul>
        {events.map((event, i) => (
          <li key={i}>
            {event.title} — {new Date(event.start).toLocaleString()}
          </li>
        ))}
      </ul>
    </div>
  );
}
