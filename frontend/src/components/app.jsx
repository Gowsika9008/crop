import React from "react";
import ImageUpload from "./components/ImageUpload";
import DiseaseList from "./components/DiseaseList";

function App() {
  return (
    <div>
      <h2>🌱 Crop Disease Detection</h2>
      <ImageUpload />
      <DiseaseList />
    </div>
  );
}

export default App;
