import axios from "axios";

const API = axios.create({
  baseURL: "http://127.0.0.1:5000", // Flask backend URL
});

export const predictDisease = async (leafData) => {
  try {
    const response = await API.post("/predict", { leaf: leafData });
    return response.data;
  } catch (error) {
    console.error("Error connecting to backend:", error);
    return { error: "Backend connection failed" };
  }
};
