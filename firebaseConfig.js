import { initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";

const firebaseConfig = {
  apiKey: "AIzaSyDOAkXr2ts6gsKJJK3Ii_GBd5maTK22yBQ",
  authDomain: "surepark-baguio.firebaseapp.com",
  databaseURL: "https://surepark-baguio-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "surepark-baguio",
  storageBucket: "surepark-baguio.appspot.com",
  messagingSenderId: "1091312797710",
  appId: "1:1091312797710:web:d42727c8fbd197c096945f"
};

const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);