import React, { useEffect, useState } from "react";

function DiseaseList() {
  const [alerts, setAlerts] = useState([]);

  useEffect(() => {
    fetch("http://127.0.0.1:5000/alerts") // Flask API
      .then((res) => res.json())
      .then((data) => setAlerts(data))
      .catch((err) => console.error("Error fetching alerts:", err));
  }, []);

  return (
    <div>
      <h3>Recent Alerts</h3>
      <ul>
        {alerts.map((alert, i) => (
          <li key={i}>
            {alert.crop} - {alert.disease} ({alert.region}) on {alert.date}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default DiseaseList;
