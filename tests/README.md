# Testing the database rules

Run these before publishing any change to `firestore.rules`. They use a made-up database on your own computer.

1. Install Node 20 or newer and Java 21.
2. Download Google's Firestore emulator: https://storage.googleapis.com/firebase-preview-drop/emulator/cloud-firestore-emulator-v1.19.8.jar
3. Start it and leave it open: `java -jar cloud-firestore-emulator-v1.19.8.jar --host 127.0.0.1 --port 8085`
4. In this folder: `npm install`, then `npm run rules`. Every test must pass.
