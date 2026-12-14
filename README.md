# Litter-Robot 4 – Custom Alexa Skill

Say things like:
- "Alexa, ask kitty box for the status"
- "Alexa, tell kitty box to start a clean cycle"
- "Alexa, ask kitty box how full the drawer is"
- "Alexa, ask kitty box for the litter level"

## Setup (Alexa-hosted, ~15 minutes)
1. Go to developer.amazon.com/alexa/console/ask → **Create Skill** → Custom model → **Alexa-hosted (Node.js)**. Use the same Amazon account as your Echo.
2. **Build tab → Interaction Model → JSON Editor**: paste `interactionModels/custom/en-US.json`, then **Save** and **Build**.
3. **Code tab**: replace `index.js` and `package.json` with the files in `lambda/`, and add `litterRobot.js`.
4. Add your Whisker login as environment variables. In Alexa-hosted skills, the simplest way is to add at the top of `index.js`:
   ```js
   process.env.WHISKER_EMAIL = 'you@example.com';
   process.env.WHISKER_PASSWORD = 'your-password';
   // process.env.ROBOT_NAME = 'Litter Box'; // optional, if you have more than one LR4
   ```
   (If you host on your own AWS Lambda instead, set these as real Lambda environment variables — safer. Use Node.js 18+.)
5. **Deploy**, then test in the **Test** tab (set to Development) with "ask kitty box for the status".
6. The skill is now live on your own Echo devices. No need to publish it.

## Notes
- Whisker has no public API. This uses the same cloud endpoints the Whisker app uses (as documented by the open-source `pylitterbot` project). If Whisker changes them, the skill may break.
- The clean command refuses to run while a cat is detected.
- Keep the skill in Development mode so your credentials never leave your own account.
