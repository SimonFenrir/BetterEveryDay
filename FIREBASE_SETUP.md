# Firebase leaderboard setup

The app only publishes a nickname, XP, mastered-word count, and streak after a learner saves a nickname. Authentication is anonymous. A Firebase Web API key is public project configuration, not a server credential. Never put a service-account key in this repository.

## Create and configure Firebase

1. In the [Firebase Console](https://console.firebase.google.com/), create or select a project.
2. In **Build → Authentication → Sign-in method**, enable **Anonymous**.
3. In **Build → Firestore Database**, create a database. Choose a location near most learners.
4. In **Build → Realtime Database**, create a database and choose a location. Copy its database URL; it is usually `https://PROJECT-default-rtdb.REGION.firebasedatabase.app`.
5. In **Project settings → General → Your apps**, register a Web app and copy its `apiKey`, `authDomain`, `projectId`, and `appId`.
6. Put those values and the Realtime Database URL in `firebaseConfig` at the top of `leaderboard.js`.
7. Publish the rules below for Firestore and Realtime Database.
8. Deploy the site over HTTPS. Save a nickname and open **Xếp hạng** to create your first public leaderboard entry.

## Firestore rules

These rules let users read the leaderboard and create/update only their own anonymous-authenticated entry. The app preserves scores after the one-time score-version migration. Since score calculation runs in a browser, a determined user can still alter their own XP; use a trusted backend/Cloud Functions plus App Check if tamper-resistant competition becomes a requirement.

```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /leaderboard/{uid} {
      allow read: if request.auth != null;
      allow create: if request.auth != null
        && request.auth.uid == uid
        && request.resource.data.keys().hasOnly([
          'nickname', 'totalXP', 'masteredCount', 'streak', 'scoreVersion', 'lastActive'
        ])
        && request.resource.data.keys().hasAll([
          'nickname', 'totalXP', 'masteredCount', 'streak', 'scoreVersion', 'lastActive'
        ])
        && request.resource.data.nickname is string
        && request.resource.data.nickname.size() >= 2
        && request.resource.data.nickname.size() <= 20
        && request.resource.data.totalXP is int
        && request.resource.data.totalXP >= 0
        && request.resource.data.masteredCount is int
        && request.resource.data.masteredCount >= 0
        && request.resource.data.streak is int
        && request.resource.data.streak >= 0
        && request.resource.data.scoreVersion == 2
        && request.resource.data.lastActive == request.time;
      allow update: if request.auth != null
        && request.auth.uid == uid
        && request.resource.data.keys().hasOnly([
          'nickname', 'totalXP', 'masteredCount', 'streak', 'scoreVersion', 'lastActive'
        ])
        && request.resource.data.keys().hasAll([
          'nickname', 'totalXP', 'masteredCount', 'streak', 'scoreVersion', 'lastActive'
        ])
        && request.resource.data.nickname is string
        && request.resource.data.nickname.size() >= 2
        && request.resource.data.nickname.size() <= 20
        && request.resource.data.totalXP is int
        && request.resource.data.totalXP >= 0
        && request.resource.data.masteredCount is int
        && request.resource.data.masteredCount >= 0
        && request.resource.data.streak is int
        && request.resource.data.streak >= 0
        && request.resource.data.scoreVersion == 2
        && request.resource.data.lastActive == request.time
        && (!resource.data.keys().hasAny(['scoreVersion'])
          || resource.data.scoreVersion < 2
          || (request.resource.data.totalXP >= resource.data.totalXP
            && request.resource.data.masteredCount >= resource.data.masteredCount));
      allow delete: if false;
    }
  }
}
```

## Realtime Database rules

Presence entries are written only by their owner. Signed-in anonymous users can read presence so the app can mark ranked players online. Disconnecting removes that connection entry; multiple tabs/connections are handled independently.

```json
{
  "rules": {
    "presence": {
      ".read": "auth != null",
      "$uid": {
        "$connectionId": {
          ".write": "auth != null && auth.uid === $uid",
          ".validate": "newData.hasChildren(['online', 'lastChanged']) && newData.child('online').isBoolean() && newData.child('lastChanged').isNumber()"
        }
      }
    }
  }
}
```
