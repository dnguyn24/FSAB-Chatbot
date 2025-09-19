import Chat from "./components/chat";
import Calendar from "./components/calendar";
import "./styles/style.css";

function App() {
  return (
    <div className="app">
      <h1>Slack Bot with Google Calendar</h1>
      <h2>Check out my backend. Its a work in progress. Had a hard time implementing frontend and backend. I would've cooked if I had more time. </h2>
      <div className="main-content">
        <Chat />
        <Calendar />
      </div>
    </div>
  );
}

export default App;
