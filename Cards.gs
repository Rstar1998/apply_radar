// ─── CARD BUILDER ─────────────────────────────────────────────────────────────
// All UI cards rendered in the Gmail sidebar

var TYPE_CONFIG = {
  assessment:            { label: 'Online Assessment',    emoji: '📝', color: '#dc2626', icon: CardService.Icon.STAR },
  interview:             { label: 'Interview Invite',     emoji: '🎤', color: '#2563eb', icon: CardService.Icon.INVITE },
  hr_outreach:           { label: 'HR Outreach',          emoji: '📞', color: '#7c3aed', icon: CardService.Icon.PHONE },
  application_received:  { label: 'Application Received', emoji: '📬', color: '#16a34a', icon: CardService.Icon.MEMBERSHIP },
  rejection:             { label: 'Rejection',            emoji: '🚫', color: '#475569', icon: CardService.Icon.PERSON },
  offer:                 { label: 'Job Offer!',           emoji: '🎉', color: '#d97706', icon: CardService.Icon.STAR },
  irrelevant:            { label: 'Not Job Related',      emoji: 'ℹ️',  color: '#94a3b8', icon: CardService.Icon.PERSON },
};

// ─── WELCOME CARD ─────────────────────────────────────────────────────────────
function buildWelcomeCard() {
  return CardService.newCardBuilder()
    .setHeader(
      CardService.newCardHeader()
        .setTitle('📡 ApplyRadar')
        .setSubtitle('AI-powered job email tracker')
        .setImageUrl('https://www.gstatic.com/images/branding/product/2x/gmail_2020q4_48dp.png')
        .setImageStyle(CardService.ImageStyle.CIRCLE)
        .setImageAltText('ApplyRadar')
    )
    .addSection(
      CardService.newCardSection()
        .addWidget(
          CardService.newDecoratedText()
            .setTopLabel('STATUS')
            .setText('Ready to analyze')
            .setBottomLabel('Open any email to get started')
            .setIcon(CardService.Icon.STAR)
            .setWrapText(true)
        )
        .addWidget(CardService.newDivider())
        .addWidget(
          CardService.newTextParagraph().setText(
            '<font color="#1e293b"><b>How ApplyRadar works</b></font>'
          )
        )
        .addWidget(
          CardService.newDecoratedText()
            .setText('Gemini AI classifies every job email')
            .setTopLabel('STEP 1 — ANALYZE')
            .setIcon(CardService.Icon.INVITE)
        )
        .addWidget(
          CardService.newDecoratedText()
            .setText('Company, role & deadlines extracted')
            .setTopLabel('STEP 2 — EXTRACT')
            .setIcon(CardService.Icon.MEMBERSHIP)
        )
        .addWidget(
          CardService.newDecoratedText()
            .setText('Google Task auto-created for you')
            .setTopLabel('STEP 3 — ACT')
            .setIcon(CardService.Icon.STAR)
        )
        .addWidget(CardService.newDivider())
        .addWidget(
          CardService.newTextParagraph().setText(
            '<font color="#64748b"><i>Detects: Assessments · Interviews · HR Outreach · Offers · Rejections</i></font>'
          )
        )
    )
    .build();
}

// ─── RESULT CARD ──────────────────────────────────────────────────────────────
function buildResultCard(classification, subject, from, messageId) {
  var cfg = TYPE_CONFIG[classification.type] || TYPE_CONFIG['irrelevant'];
  var isJobRelated = classification.isJobRelated && classification.type !== 'irrelevant';
  var isUrgent = classification.priority === 'urgent';

  var card = CardService.newCardBuilder()
    .setHeader(
      CardService.newCardHeader()
        .setTitle(cfg.emoji + '  ' + cfg.label)
        .setSubtitle(isUrgent ? '🔴  URGENT — Action Required' : '🟡  Tracking')
        .setImageUrl('https://www.gstatic.com/images/branding/product/2x/gmail_2020q4_48dp.png')
        .setImageStyle(CardService.ImageStyle.CIRCLE)
    );

  // ── Classification Badge ──
  card.addSection(
    CardService.newCardSection()
      .addWidget(
        CardService.newDecoratedText()
          .setTopLabel('CLASSIFIED AS')
          .setText(cfg.emoji + '  ' + cfg.label.toUpperCase())
          .setBottomLabel(isUrgent ? 'High priority — respond soon' : 'Added to your tracking list')
          .setIcon(cfg.icon)
          .setWrapText(false)
      )
  );

  // ── Email Details ──
  var detailsSection = CardService.newCardSection()
    .setHeader('📋  Details')
    .setCollapsible(false)
    .addWidget(
      CardService.newDecoratedText()
        .setTopLabel('COMPANY')
        .setText(classification.company || 'Unknown')
        .setIcon(CardService.Icon.MEMBERSHIP)
        .setWrapText(false)
    )
    .addWidget(
      CardService.newDecoratedText()
        .setTopLabel('ROLE')
        .setText(classification.role || 'Unknown')
        .setIcon(CardService.Icon.PERSON)
        .setWrapText(true)
    )
    .addWidget(
      CardService.newDecoratedText()
        .setTopLabel('FROM')
        .setText(from)
        .setIcon(CardService.Icon.INVITE)
        .setWrapText(true)
    );

  if (classification.deadline) {
    var deadlineDate = new Date(classification.deadline);
    var daysLeft = Math.ceil((deadlineDate - Date.now()) / 86400000);
    var urgencyLabel = daysLeft < 0 ? '⚠️ OVERDUE' : daysLeft === 0 ? '⚠️ TODAY' : daysLeft + ' days left';
    detailsSection.addWidget(
      CardService.newDecoratedText()
        .setTopLabel('DEADLINE')
        .setText(deadlineDate.toDateString())
        .setBottomLabel(urgencyLabel)
        .setIcon(CardService.Icon.STAR)
        .setWrapText(false)
    );
  }

  card.addSection(detailsSection);

  // ── Gemini Summary ──
  card.addSection(
    CardService.newCardSection()
      .setHeader('🤖  AI Summary')
      .addWidget(
        CardService.newTextParagraph().setText(
          '<font color="#1e293b">' + (classification.summary || 'No summary available.') + '</font>'
        )
      )
  );

  // ── Actions ──
  if (isJobRelated) {
    var actionSection = CardService.newCardSection()
      .setHeader('⚡  Quick Actions');

    var taskAction = CardService.newAction()
      .setFunctionName('onCreateTask')
      .setParameters({
        company:  classification.company || 'Unknown',
        role:     classification.role || 'Unknown',
        type:     classification.type,
        summary:  classification.summary || '',
        deadline: classification.deadline || '',
        priority: classification.priority || 'tracking',
      });

    actionSection.addWidget(
      CardService.newTextButton()
        .setText('✅  Create Google Task')
        .setTextButtonStyle(CardService.TextButtonStyle.FILLED)
        .setBackgroundColor('#4f46e5')
        .setOnClickAction(taskAction)
    );

    // Slack button disabled — uncomment onNotifySlack in Code.gs to re-enable

    card.addSection(actionSection);
  } else {
    card.addSection(
      CardService.newCardSection()
        .addWidget(
          CardService.newDecoratedText()
            .setText('No action needed')
            .setBottomLabel('This email doesn\'t appear to be job-related.')
            .setIcon(CardService.Icon.PERSON)
        )
    );
  }

  // ── Footer ──
  card.addSection(
    CardService.newCardSection()
      .addWidget(CardService.newDivider())
      .addWidget(
        CardService.newTextParagraph()
          .setText('<font color="#94a3b8"><i>📡 ApplyRadar · Powered by Gemini 2.5 Flash</i></font>')
      )
  );

  return card.build();
}

// ─── ERROR CARD ───────────────────────────────────────────────────────────────
function buildErrorCard(message) {
  return CardService.newCardBuilder()
    .setHeader(
      CardService.newCardHeader()
        .setTitle('❌  Error')
        .setSubtitle('Something went wrong')
        .setImageUrl('https://www.gstatic.com/images/branding/product/2x/gmail_2020q4_48dp.png')
        .setImageStyle(CardService.ImageStyle.CIRCLE)
    )
    .addSection(
      CardService.newCardSection()
        .addWidget(
          CardService.newDecoratedText()
            .setTopLabel('ERROR DETAILS')
            .setText(message || 'Unknown error occurred.')
            .setIcon(CardService.Icon.STAR)
            .setWrapText(true)
        )
        .addWidget(
          CardService.newTextParagraph().setText(
            '<font color="#64748b">Try closing and reopening the add-on.</font>'
          )
        )
    )
    .build();
}

// ─── NOTIFICATION ─────────────────────────────────────────────────────────────
function buildSuccessNotification(message) {
  return CardService.newActionResponseBuilder()
    .setNotification(
      CardService.newNotification().setText(message)
    )
    .build();
}
