const Alexa = require('ask-sdk-core');
const lr = require('./litterRobot');

const STATUS = {
  ROBOT_IDLE: 'ready', ROBOT_CLEAN: 'cleaning', ROBOT_CAT_DETECT: 'detecting a cat',
  ROBOT_CAT_DETECT_DELAY: 'waiting to clean after a visit', ROBOT_POWER_OFF: 'powered off',
  ROBOT_BONNET: 'reporting the bonnet is removed', ROBOT_FIND_DUMP: 'emptying',
};
const pct = (n) => `${Math.round(Number(n) || 0)} percent`;

const say = (h, text, end = true) => {
  const r = h.responseBuilder.speak(text);
  return end ? r.withShouldEndSession(true).getResponse() : r.reprompt('What would you like to do?').getResponse();
};

const handler = (intent, fn) => ({
  canHandle: (h) => Alexa.getRequestType(h.requestEnvelope) === 'IntentRequest'
    && Alexa.getIntentName(h.requestEnvelope) === intent,
  handle: async (h) => {
    try { return say(h, await fn()); } catch (e) {
      console.error(e);
      return say(h, "Sorry, I couldn't reach your Litter-Robot right now.");
    }
  },
});

const Launch = {
  canHandle: (h) => Alexa.getRequestType(h.requestEnvelope) === 'LaunchRequest',
  handle: (h) => say(h, 'You can ask for status, start a clean cycle, or check the drawer. What would you like?', false),
};

const Status = handler('StatusIntent', async () => {
  const r = await lr.getRobot();
  if (!r.isOnline) return `${r.name} appears to be offline.`;
  const state = STATUS[r.robotStatus] || r.robotStatus.replace(/^ROBOT_/, '').toLowerCase().replace(/_/g, ' ');
  return `${r.name} is ${state}. The waste drawer is ${pct(r.DFILevelPercent)} full`
    + `${r.isDFIFull ? ', and needs emptying' : ''}. Litter level is ${pct(r.litterLevelPercentage)}.`;
});
const Drawer = handler('DrawerLevelIntent', async () => {
  const r = await lr.getRobot();
  return r.isDFIFull ? 'The waste drawer is full. Time to empty it.'
    : `The waste drawer is ${pct(r.DFILevelPercent)} full.`;
});
const Litter = handler('LitterLevelIntent', async () => {
  const r = await lr.getRobot();
  return `The litter level is ${pct(r.litterLevelPercentage)}.`;
});
const Clean = handler('StartCleanIntent', async () => {
  const r = await lr.getRobot();
  if (r.robotStatus === 'ROBOT_CAT_DETECT') return 'A cat is in the box right now, so I won\'t start a cycle.';
  await lr.sendCommand('cleanCycle');
  return `Starting a clean cycle on ${r.name}.`;
});
const PowerOn = handler('PowerOnIntent', async () => { const r = await lr.sendCommand('powerOn'); return `Turning on ${r.name}.`; });
const PowerOff = handler('PowerOffIntent', async () => { const r = await lr.sendCommand('powerOff'); return `Turning off ${r.name}.`; });

const Help = {
  canHandle: (h) => Alexa.getRequestType(h.requestEnvelope) === 'IntentRequest'
    && Alexa.getIntentName(h.requestEnvelope) === 'AMAZON.HelpIntent',
  handle: (h) => say(h, 'Try: what\'s the status, start a clean cycle, how full is the drawer, or what\'s the litter level.', false),
};
const Stop = {
  canHandle: (h) => Alexa.getRequestType(h.requestEnvelope) === 'IntentRequest'
    && ['AMAZON.StopIntent', 'AMAZON.CancelIntent', 'AMAZON.FallbackIntent'].includes(Alexa.getIntentName(h.requestEnvelope)),
  handle: (h) => say(h, 'Okay.'),
};
const SessionEnded = {
  canHandle: (h) => Alexa.getRequestType(h.requestEnvelope) === 'SessionEndedRequest',
  handle: (h) => h.responseBuilder.getResponse(),
};
const Errors = {
  canHandle: () => true,
  handle: (h, e) => { console.error(e); return say(h, 'Sorry, something went wrong.'); },
};

exports.handler = Alexa.SkillBuilders.custom()
  .addRequestHandlers(Launch, Status, Drawer, Litter, Clean, PowerOn, PowerOff, Help, Stop, SessionEnded)
  .addErrorHandlers(Errors)
  .lambda();
