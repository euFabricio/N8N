return workflow('lead-automation', 'Lead Outreach & Meeting Scheduler')
  .add(
    trigger({
      type: 'n8n-nodes-base.webhook',
      version: 2.1,
      config: {
        name: 'Receive Lead',
        parameters: {
          httpMethod: 'POST',
          path: 'new-lead',
          responseMode: 'onReceived'
        },
        position: [240, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Extract Lead Data',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              { id: 'name', name: 'leadName', value: '={{ $json.body.name }}', type: 'string' },
              { id: 'email', name: 'leadEmail', value: '={{ $json.body.email }}', type: 'string' },
              { id: 'company', name: 'company', value: '={{ $json.body.company }}', type: 'string' },
              { id: 'interest', name: 'interest', value: '={{ $json.body.interest || $json.body.message }}', type: 'string' },
              { id: 'phone', name: 'phone', value: '={{ $json.body.phone }}', type: 'string' }
            ]
          },
          options: {}
        },
        position: [540, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Determine Best Brochure',
        parameters: {
          mode: 'runOnceForEachItem',
          jsCode: `// Analyze lead interest and determine the most relevant brochure
const interest = $input.item.json.interest?.toLowerCase() || '';
const company = $input.item.json.company?.toLowerCase() || '';

// Define brochure mapping based on keywords
const brochures = {
  enterprise: {
    name: 'Enterprise Solutions Brochure',
    url: placeholder('URL to Enterprise brochure PDF'),
    keywords: ['enterprise', 'large', 'scale', 'corporate', 'organization']
  },
  startup: {
    name: 'Startup Package Brochure',
    url: placeholder('URL to Startup brochure PDF'),
    keywords: ['startup', 'small business', 'new company', 'entrepreneur']
  },
  ecommerce: {
    name: 'E-commerce Solutions Brochure',
    url: placeholder('URL to E-commerce brochure PDF'),
    keywords: ['ecommerce', 'online store', 'shop', 'retail', 'sales']
  },
  saas: {
    name: 'SaaS Platform Brochure',
    url: placeholder('URL to SaaS brochure PDF'),
    keywords: ['saas', 'software', 'platform', 'cloud', 'subscription']
  },
  general: {
    name: 'General Services Brochure',
    url: placeholder('URL to General brochure PDF'),
    keywords: []
  }
};

// Find best matching brochure
let selectedBrochure = brochures.general;
let maxMatches = 0;

for (const [key, brochure] of Object.entries(brochures)) {
  if (key === 'general') continue;
  
  const matches = brochure.keywords.filter(keyword => 
    interest.includes(keyword) || company.includes(keyword)
  ).length;
  
  if (matches > maxMatches) {
    maxMatches = matches;
    selectedBrochure = brochure;
  }
}

return {
  json: {
    ...($input.item.json),
    brochureName: selectedBrochure.name,
    brochureUrl: selectedBrochure.url,
    matchScore: maxMatches
  }
};`
        },
        position: [840, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.emailSend',
      version: 2.1,
      config: {
        name: 'Send Welcome Email with Brochure',
        parameters: {
          fromEmail: placeholder('Your company email (e.g., sales@company.com)'),
          toEmail: '={{ $json.leadEmail }}',
          subject: 'Welcome! Here\'s the information you requested',
          emailFormat: 'html',
          html: `<p>Hi {{ $json.leadName }},</p>

<p>Thank you for your interest in our services! We're excited to connect with you.</p>

<p>Based on your inquiry about <strong>{{ $json.interest }}</strong>, we've selected our <strong>{{ $json.brochureName }}</strong> which we believe will be most relevant to your needs.</p>

<p>You can download the brochure here: <a href="{{ $json.brochureUrl }}">{{ $json.brochureName }}</a></p>

<p>We'd love to schedule a meeting to discuss how we can help {{ $json.company }} achieve its goals. Please check your calendar for a meeting invitation.</p>

<p>Looking forward to speaking with you soon!</p>

<p>Best regards,<br>
Your Sales Team</p>`,
          options: {
            attachments: `brochure={{ $json.brochureUrl }}`
          }
        },
        credentials: {
          smtp: newCredential('SMTP Email Account')
        },
        position: [1140, 300]
      }
    })
  )
  .add(
    node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Prepare Meeting Data',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              { id: 'summary', name: 'summary', value: '={{ "Discovery Call with " + $json.leadName + " (" + $json.company + ")" }}', type: 'string' },
              { id: 'description', name: 'description', value: '={{ "Initial consultation to discuss " + $json.interest }}', type: 'string' },
              { id: 'attendees', name: 'attendees', value: '={{ $json.leadEmail }}', type: 'string' },
              { id: 'duration', name: 'duration', value: 30, type: 'number' },
              { id: 'startTime', name: 'startTime', value: '={{ $now.plus({ days: 2 }).set({ hour: 14, minute: 0 }).toISO() }}', type: 'string' },
              { id: 'endTime', name: 'endTime', value: '={{ $now.plus({ days: 2 }).set({ hour: 14, minute: 30 }).toISO() }}', type: 'string' }
            ]
          },
          options: {}
        },
        position: [1140, 500]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.googleCalendar',
      version: 1.3,
      config: {
        name: 'Create Calendar Meeting',
        parameters: {
          resource: 'event',
          operation: 'create',
          calendar: { __rl: true, mode: 'list', value: 'primary' },
          useDefaultReminders: true,
          additionalFields: {
            start: '={{ $json.startTime }}',
            end: '={{ $json.endTime }}',
            summary: '={{ $json.summary }}',
            description: '={{ $json.description }}',
            attendees: '={{ $json.attendees }}',
            sendUpdates: 'all',
            conferenceData: 'addGoogleMeet'
          }
        },
        credentials: {
          googleCalendarOAuth2Api: newCredential('Google Calendar')
        },
        position: [1440, 500]
      }
    })
  )
  .add(
    sticky('## Lead Automation Workflow\n\nThis workflow:\n1. Receives leads via webhook\n2. Analyzes their interest to select the most relevant brochure\n3. Sends a personalized welcome email with the brochure\n4. Automatically schedules a discovery meeting\n\n**Setup Required:**\n- Configure webhook URL in your website form\n- Upload brochures and update URLs in the code node\n- Connect SMTP and Google Calendar credentials', {
      color: 4,
      position: [80, 100],
      width: 400,
      height: 280
    })
  );