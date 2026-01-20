return workflow('lead-qualification', 'AI Lead Qualification & Scheduling')
  .add(
    trigger({
      type: 'n8n-nodes-base.webhook',
      version: 2.1,
      config: {
        name: 'Form Submission Webhook',
        parameters: {
          httpMethod: 'POST',
          path: 'lead-form',
          responseMode: 'responseNode'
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
        name: 'Extract Form Data',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              { id: 'name', name: 'leadName', value: '={{ $json.body.name }}', type: 'string' },
              { id: 'email', name: 'leadEmail', value: '={{ $json.body.email }}', type: 'string' },
              { id: 'company', name: 'company', value: '={{ $json.body.company }}', type: 'string' },
              { id: 'budget', name: 'budget', value: '={{ $json.body.budget }}', type: 'string' },
              { id: 'timeline', name: 'timeline', value: '={{ $json.body.timeline }}', type: 'string' },
              { id: 'message', name: 'message', value: '={{ $json.body.message }}', type: 'string' }
            ]
          }
        },
        position: [540, 400]
      }
    })
  )
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'AI Lead Qualifier',
        parameters: {
          text: `Analyze this lead submission and determine if they are qualified for a sales call.

Lead Information:
- Name: {{ $json.leadName }}
- Email: {{ $json.leadEmail }}
- Company: {{ $json.company }}
- Budget: {{ $json.budget }}
- Timeline: {{ $json.timeline }}
- Message: {{ $json.message }}

Qualification Criteria:
1. Budget should be reasonable (not "free" or "minimal")
2. Timeline should be defined (not "just browsing")
3. Company name should be provided
4. Message should show genuine interest

Respond with a JSON object containing:
{
  "qualified": true/false,
  "score": 0-100,
  "reason": "explanation of qualification decision",
  "suggestedMeetingDuration": 30 or 60 (minutes),
  "priority": "high", "medium", or "low"
}`,
          options: {
            systemMessage: 'You are an expert sales lead qualifier. Analyze leads objectively and provide structured JSON responses.'
          }
        },
        subnodes: {
          model: node({
            type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
            version: 1.3,
            config: {
              name: 'OpenAI GPT-4',
              parameters: {
                model: 'gpt-4',
                options: {
                  temperature: 0.3
                }
              },
              credentials: {
                openAiApi: newCredential('OpenAI API')
              }
            }
          })
        },
        position: [840, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Parse AI Response',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              { id: 'qualified', name: 'qualified', value: '={{ JSON.parse($json.output).qualified }}', type: 'boolean' },
              { id: 'score', name: 'qualificationScore', value: '={{ JSON.parse($json.output).score }}', type: 'number' },
              { id: 'reason', name: 'qualificationReason', value: '={{ JSON.parse($json.output).reason }}', type: 'string' },
              { id: 'duration', name: 'meetingDuration', value: '={{ JSON.parse($json.output).suggestedMeetingDuration }}', type: 'number' },
              { id: 'priority', name: 'priority', value: '={{ JSON.parse($json.output).priority }}', type: 'string' }
            ]
          },
          options: {
            includePreviousData: true
          }
        },
        position: [1140, 400]
      }
    })
  )
  .then(
    ifBranch([
      // TRUE BRANCH: Qualified lead - Schedule appointment
      node({
        type: 'n8n-nodes-base.googleCalendar',
        version: 1.3,
        config: {
          name: 'Create Calendar Event',
          parameters: {
            resource: 'event',
            operation: 'create',
            calendar: { mode: 'list', value: placeholder('Your Google Calendar ID') },
            useDefaultReminders: false,
            additionalFields: {
              start: '={{ $now.plus(2, "days").set({ hour: 14, minute: 0 }).toISO() }}',
              end: '={{ $now.plus(2, "days").set({ hour: 14, minute: 0 }).plus($json.meetingDuration, "minutes").toISO() }}',
              summary: '={{ "Sales Call - " + $json.leadName + " (" + $json.company + ")" }}',
              description: `Lead Qualification Score: {{ $json.qualificationScore }}/100\nPriority: {{ $json.priority }}\n\nReason: {{ $json.qualificationReason }}\n\nLead Details:\n- Email: {{ $json.leadEmail }}\n- Company: {{ $json.company }}\n- Budget: {{ $json.budget }}\n- Timeline: {{ $json.timeline }}\n\nOriginal Message:\n{{ $json.message }}`,
              attendees: ['{{ $json.leadEmail }}'],
              sendUpdates: 'all',
              location: 'Video Call'
            },
            remindersUi: {
              remindersValues: [
                { method: 'email', minutes: 60 },
                { method: 'popup', minutes: 15 }
              ]
            }
          },
          credentials: {
            googleCalendarOAuth2Api: newCredential('Google Calendar')
          },
          position: [1740, 250]
        }
      })
      .then(
        node({
          type: 'n8n-nodes-base.emailSend',
          version: 2.1,
          config: {
            name: 'Send Qualified Lead Email',
            parameters: {
              fromEmail: placeholder('your-email@company.com'),
              toEmail: '={{ $json.leadEmail }}',
              subject: '🎉 Your Meeting is Scheduled!',
              emailFormat: 'html',
              html: `<h2>Great news, {{ $json.leadName }}!</h2>

<p>Thank you for your interest in our services. Based on your submission, we've scheduled a personalized consultation call with our team.</p>

<h3>Meeting Details:</h3>
<ul>
  <li><strong>Date & Time:</strong> {{ $now.plus(2, "days").set({ hour: 14, minute: 0 }).toFormat("MMMM d, yyyy 'at' h:mm a") }}</li>
  <li><strong>Duration:</strong> {{ $json.meetingDuration }} minutes</li>
  <li><strong>Location:</strong> Video Call (link in calendar invite)</li>
</ul>

<p>A calendar invitation has been sent to your email. Please accept it to confirm your attendance.</p>

<h3>What to Expect:</h3>
<p>During our call, we'll discuss:</p>
<ul>
  <li>Your specific needs and goals</li>
  <li>How our solutions can help {{ $json.company }}</li>
  <li>Timeline and next steps</li>
</ul>

<p>If you need to reschedule, please reply to this email.</p>

<p>Looking forward to speaking with you!</p>

<p>Best regards,<br>Sales Team</p>`,
              options: {
                allowUnauthorizedCerts: false
              }
            },
            credentials: {
              smtp: newCredential('SMTP Email Account')
            },
            position: [2040, 250]
          }
        })
      )
      .then(
        node({
          type: 'n8n-nodes-base.respondToWebhook',
          version: 1.5,
          config: {
            name: 'Respond Success',
            parameters: {
              responseDataSource: 'set',
              responseBody: {
                success: true,
                message: 'Thank you! Your meeting has been scheduled.',
                qualified: true,
                meetingScheduled: true
              },
              options: {
                responseCode: 200
              }
            },
            position: [2340, 250]
          }
        })
      ),
      // FALSE BRANCH: Not qualified - Send polite rejection
      node({
        type: 'n8n-nodes-base.emailSend',
        version: 2.1,
        config: {
          name: 'Send Thank You Email',
          parameters: {
            fromEmail: placeholder('your-email@company.com'),
            toEmail: '={{ $json.leadEmail }}',
            subject: 'Thank you for your interest',
            emailFormat: 'html',
            html: `<h2>Thank you for reaching out, {{ $json.leadName }}!</h2>

<p>We appreciate you taking the time to learn about our services.</p>

<p>Based on the information provided, we believe our solution may not be the best fit for {{ $json.company }} at this time. However, we'd love to stay in touch!</p>

<h3>Here are some resources that might help:</h3>
<ul>
  <li>Our blog with industry insights</li>
  <li>Free tools and templates</li>
  <li>Upcoming webinars</li>
</ul>

<p>If your needs change or you'd like to discuss further, please don't hesitate to reach out.</p>

<p>Best regards,<br>Sales Team</p>`,
            options: {
              allowUnauthorizedCerts: false
            }
          },
          credentials: {
            smtp: newCredential('SMTP Email Account')
          },
          position: [1740, 550]
        }
      })
      .then(
        node({
          type: 'n8n-nodes-base.respondToWebhook',
          version: 1.5,
          config: {
            name: 'Respond Received',
            parameters: {
              responseDataSource: 'set',
              responseBody: {
                success: true,
                message: 'Thank you for your submission. We\'ll be in touch soon.',
                qualified: false
              },
              options: {
                responseCode: 200
              }
            },
            position: [2040, 550]
          }
        })
      )
    ], {
      name: 'Is Lead Qualified?',
      parameters: {
        conditions: {
          options: {
            caseSensitive: true,
            leftValue: '',
            typeValidation: 'strict'
          },
          conditions: [
            {
              leftValue: '={{ $json.qualified }}',
              rightValue: true,
              operator: { type: 'boolean', operation: 'equals' }
            }
          ]
        }
      },
      position: [1440, 400]
    })
  )
  .add(
    sticky('## 📋 Lead Qualification Workflow\n\nThis workflow:\n1. Receives form submissions via webhook\n2. Uses AI to analyze and qualify leads\n3. Schedules calendar appointments for qualified prospects\n4. Sends appropriate follow-up emails\n\n**Setup Required:**\n- Configure OpenAI API credentials\n- Configure Google Calendar credentials\n- Configure SMTP email credentials\n- Set your calendar ID and email addresses', {
      color: 5,
      position: [240, 100],
      width: 400,
      height: 220
    })
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true
  });