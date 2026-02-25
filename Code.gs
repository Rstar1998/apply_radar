// ─── CONFIGURATION ────────────────────────────────────────────────────────────
// Store these in Apps Script Project Settings → Script Properties
// GEMINI_API_KEY  → your Gemini API key from aistudio.google.com
// SLACK_WEBHOOK   → your Slack incoming webhook URL (disabled for now)

function getConfig() {
  const props = PropertiesService.getScriptProperties();
  return {
    geminiKey: props.getProperty('GEMINI_API_KEY'),
    // slackWebhook: props.getProperty('SLACK_WEBHOOK'), // disabled
  };
}

// ─── HOMEPAGE (shown when no email is open) ───────────────────────────────────
function onHomepage() {
  return buildWelcomeCard();
}

// ─── CONTEXTUAL TRIGGER (fires when an email is opened in Gmail) ──────────────
function onGmailMessage(e) {
  try {
    const messageId = e.gmail.messageId;
    const accessToken = e.gmail.accessToken;
    GmailApp.setCurrentMessageAccessToken(accessToken);

    const message = GmailApp.getMessageById(messageId);
    const subject = message.getSubject();
    const from    = message.getFrom();
    const body    = message.getPlainBody().substring(0, 2000);

    const classification = classifyWithGemini({ subject, from, body });
    return buildResultCard(classification, subject, from, messageId);

  } catch (err) {
    return buildErrorCard(err.message);
  }
}

// ─── AUTO TRIGGER SETUP ───────────────────────────────────────────────────────
// Run this ONCE manually from the Apps Script editor to enable auto task creation:
// Extensions → Apps Script → select setupAutoTrigger → Run
function setupAutoTrigger() {
  // Delete any existing triggers to avoid duplicates
  ScriptApp.getProjectTriggers().forEach(t => {
    if (t.getHandlerFunction() === 'processNewEmails') {
      ScriptApp.deleteTrigger(t);
    }
  });

  // Run every 10 minutes
  ScriptApp.newTrigger('processNewEmails')
    .timeBased()
    .everyMinutes(10)
    .create();

  Logger.log('✅ ApplyRadar auto-trigger set up — runs every 10 minutes.');
}

// ─── AUTO TASK CREATION ───────────────────────────────────────────────────────
// Scans your inbox for new unread emails, classifies them, and auto-creates
// a Google Task for any job-related emails found.
function processNewEmails() {
  const LABEL_NAME = 'ApplyRadar/Processed';

  // Get or create the tracking label
  let label = GmailApp.getUserLabelByName(LABEL_NAME);
  if (!label) {
    label = GmailApp.createLabel(LABEL_NAME);
  }

  // Search recent unread emails NOT yet labelled by us (last 1 day to be safe)
  const threads = GmailApp.search('is:unread -label:' + LABEL_NAME + ' newer_than:1d (category:primary OR category:updates)', 0, 20);

  threads.forEach(thread => {
    const message = thread.getMessages()[thread.getMessageCount() - 1]; // latest message
    const subject = message.getSubject();
    const from    = message.getFrom();
    const body    = message.getPlainBody().substring(0, 2000);

    let classification;
    try {
      classification = classifyWithGemini({ subject, from, body });
    } catch (err) {
      Logger.log('Gemini error for "' + subject + '": ' + err.message);
      thread.addLabel(label); // still label it so we skip it next time
      return;
    }

    // Auto-create a task for job-related emails
    if (classification.isJobRelated && classification.type !== 'irrelevant') {
      const threadId = thread.getId();
      autoCreateTask(classification, threadId);
    }

    // Label the thread so we don't reprocess it
    thread.addLabel(label);
  });
}

// ─── AUTO TASK CREATION HELPER ────────────────────────────────────────────────
function autoCreateTask(classification, threadId) {
  const TYPE_EMOJIS = {
    assessment: '🚨', interview: '🎤', hr_outreach: '📞',
    application_received: '📬', rejection: '❌', offer: '🎉',
  };

  const emoji = TYPE_EMOJIS[classification.type] || '📌';
  const title = `${emoji} ${classification.company} — ${classification.role} [${classification.type.toUpperCase()}]`;

  let dueDate = classification.deadline || '';
  if (!dueDate) {
    const d = new Date();
    d.setDate(d.getDate() + (
      classification.type === 'assessment' || classification.type === 'interview' ? 1 : 7
    ));
    dueDate = d.toISOString();
  }

  const gmailLink = threadId
    ? 'https://mail.google.com/mail/u/0/#inbox/' + threadId
    : 'https://mail.google.com';

  const notes = classification.summary +
    '\n\n📧 Open email: ' + gmailLink;

  const taskPayload = {
    title: title,
    notes: notes,
    due: new Date(dueDate).toISOString(),
    status: 'needsAction',
  };

  const resp = UrlFetchApp.fetch(
    'https://tasks.googleapis.com/tasks/v1/lists/@default/tasks',
    {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
      payload: JSON.stringify(taskPayload),
    }
  );

  Logger.log(
    resp.getResponseCode() === 200 || resp.getResponseCode() === 201
      ? '✅ Auto-created task: ' + title
      : '❌ Task creation failed: ' + resp.getContentText()
  );
}

// ─── MANUAL ACTION: Create Google Task (from sidebar button) ──────────────────
function onCreateTask(e) {
  const params = e.commonEventObject.parameters;
  const { company, role, type, summary, deadline } = params;

  const TYPE_EMOJIS = {
    assessment: '🚨', interview: '🎤', hr_outreach: '📞',
    application_received: '📬', rejection: '❌', offer: '🎉',
  };
  const emoji = TYPE_EMOJIS[type] || '📌';
  const title = `${emoji} ${company} — ${role} [${type.toUpperCase()}]`;

  let dueDate = deadline || '';
  if (!dueDate) {
    const d = new Date();
    d.setDate(d.getDate() + (type === 'assessment' || type === 'interview' ? 1 : 7));
    dueDate = d.toISOString();
  }

  const taskPayload = {
    title: title,
    notes: summary,
    due: new Date(dueDate).toISOString(),
    status: 'needsAction',
  };

  const resp = UrlFetchApp.fetch(
    'https://tasks.googleapis.com/tasks/v1/lists/@default/tasks',
    {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
      payload: JSON.stringify(taskPayload),
    }
  );

  if (resp.getResponseCode() === 200 || resp.getResponseCode() === 201) {
    return buildSuccessNotification('✅ Task created in Google Tasks!');
  } else {
    return buildSuccessNotification('❌ Task creation failed. Check permissions.');
  }
}

// ─── ACTION: Send Slack Notification (DISABLED) ──────────────────────────────
// Uncomment below to re-enable Slack notifications
/*
function onNotifySlack(e) {
  const params = e.commonEventObject.parameters;
  const { company, role, type, summary, deadline, priority } = params;
  const config = getConfig();

  if (!config.slackWebhook) {
    return buildSuccessNotification('❌ Slack webhook not configured in Script Properties.');
  }

  const PRIORITY_EMOJI = { urgent: '🔴', tracking: '🟡' };
  const TYPE_LABELS = {
    assessment: '📝 Online Assessment', interview: '🎤 Interview Invite',
    hr_outreach: '📞 HR Outreach', application_received: '📬 Application Received',
    rejection: '❌ Rejection', offer: '🎉 Job Offer!',
  };

  const blocks = [
    {
      type: 'header',
      text: { type: 'plain_text', text: `${PRIORITY_EMOJI[priority] || '⚪'} Job Alert: ${TYPE_LABELS[type] || type}`, emoji: true },
    },
    {
      type: 'section',
      fields: [
        { type: 'mrkdwn', text: `*Company:*\n${company}` },
        { type: 'mrkdwn', text: `*Role:*\n${role}` },
        { type: 'mrkdwn', text: `*Priority:*\n${priority === 'urgent' ? '*URGENT*' : 'Tracking'}` },
        { type: 'mrkdwn', text: `*Deadline:*\n${deadline ? new Date(deadline).toDateString() : 'None'}` },
      ],
    },
    { type: 'section', text: { type: 'mrkdwn', text: `📋 *Summary:*\n${summary}` } },
    { type: 'context', elements: [{ type: 'mrkdwn', text: 'Sent by *ApplyRadar* Gmail Add-on · <https://mail.google.com|Open Gmail>' }] },
  ];

  UrlFetchApp.fetch(config.slackWebhook, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({ blocks }),
  });

  return buildSuccessNotification('✅ Slack notification sent!');
}
*/
