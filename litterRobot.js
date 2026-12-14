// Minimal client for the (unofficial) Whisker Litter-Robot 4 cloud API.
// Endpoints/IDs are the ones used by the open-source pylitterbot project and may change.
const {
  CognitoUserPool, CognitoUser, AuthenticationDetails,
} = require('amazon-cognito-identity-js');

const POOL = new CognitoUserPool({
  UserPoolId: 'us-east-1_rjhNnZVAm',
  ClientId: '4552ujeu3aic90nf8qn53levmn',
});
const LR4_API = 'https://lr4.iothings.site/graphql';

let cached = null; // { idToken, userId, exp } reused across warm Lambda calls

function login() {
  return new Promise((resolve, reject) => {
    const user = new CognitoUser({ Username: process.env.WHISKER_EMAIL, Pool: POOL });
    const auth = new AuthenticationDetails({
      Username: process.env.WHISKER_EMAIL,
      Password: process.env.WHISKER_PASSWORD,
    });
    user.authenticateUser(auth, {
      onSuccess: (session) => {
        const id = session.getIdToken();
        const p = id.decodePayload();
        resolve({ idToken: id.getJwtToken(), userId: p.mid || p.sub, exp: p.exp * 1000 });
      },
      onFailure: reject,
    });
  });
}

async function session() {
  if (!cached || Date.now() > cached.exp - 60000) cached = await login();
  return cached;
}

async function gql(query, variables) {
  const { idToken } = await session();
  const res = await fetch(LR4_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (json.errors) throw new Error(JSON.stringify(json.errors));
  return json.data;
}

async function getRobot() {
  const { userId } = await session();
  const data = await gql(
    `query GetLR4($userId: String!) {
      getLitterRobot4ByUser(userId: $userId) {
        serial name robotStatus unitPowerStatus isOnline
        DFILevelPercent isDFIFull litterLevelPercentage catWeight
      }
    }`, { userId });
  const robots = data.getLitterRobot4ByUser || [];
  if (!robots.length) throw new Error('No Litter-Robot 4 found on this account');
  const wanted = process.env.ROBOT_NAME;
  return robots.find((r) => wanted && r.name.toLowerCase() === wanted.toLowerCase()) || robots[0];
}

async function sendCommand(command) {
  const robot = await getRobot();
  await gql(
    `mutation Cmd($serial: String!, $command: String!, $value: String, $commandSource: String) {
      sendLitterRobot4Command(input: {serial: $serial, command: $command, value: $value, commandSource: $commandSource})
    }`, { serial: robot.serial, command, value: null, commandSource: 'alexa-custom-skill' });
  return robot;
}

module.exports = { getRobot, sendCommand };
