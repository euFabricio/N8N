return workflow('lead-qualification', 'AI Lead Qualification & Scheduling')
  .add(
    trigger({
      type: 'n8n-nodes-base.webhook',
      version: 2.1,
      config: {
        name: 'Form Submission',
        parameters: {
          httpMethod: 'POST',
          path: 'lead-submission',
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
              { id: '1', name: 'name', value: '={{ $json.body.name }}', type: 'string' },
              { id: '2', name: 'email', value: '={{ $json.body.email }}', type: 'string' },
              { id: '3', name: 'company', value: '={{ $json.body.company }}', type: 'string' },
              { id: '4', name: 'phone', value: '={{ $json.body.phone }}', type: 'string' },
              { id: '5', name: 'message', value: '={{ $json.body.message }}', type: 'string' },
              { id: '6', name: 'budget', value: '={{ $json.body.budget }}', type: 'string' },
              { id: '7', name: 'timeline', value: '={{ $json.body.timeline }}', type: 'string' }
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
          text: `Analyze this lead submission and determine if they are qualified for a sales call.\n\nLead Information:\nName: {{ $json.name }}\nCompany: {{ $json.company }}\nEmail: {{ $json.email }}\nPhone: {{ $json.phone }}\nBudget: {{ $json.budget }}\nTimeline: {{ $json.timeline }}\nMessage: {{ $json.message }}\n\nQualification Criteria:\n1. Budget should be at least $5,000 or indicate serious interest\n2. Timeline should be within 6 months\n3. Message should show clear business need\n4. Company information should be provided\n\nProvide your analysis in this exact JSON format:\n{\n  "qualified": true/false,\n  "score": 0-100,\n  "reason": "brief explanation",\n  "priority": "high/medium/low",\n  "recommended_action": "schedule_call/send_info/follow_up_later"\n}`,
          hasOutputParser: false,
          options: {
            systemMessage: 'You are an expert sales lead qualification assistant. Analyze leads objectively based on the criteria provided and return only valid JSON.'
          }
        },
        subnodes: {
          model: node({
            type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
            version: 1.3,
            config: {
              name: 'OpenAI GPT-4',
              parameters: {
                model: 'gpt-4o-mini',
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
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Parse AI Response',
        parameters: {
          mode: 'runOnceForEachItem',
          jsCode: `// Extract JSON from AI response\nconst aiOutput = $input.item.json.output;\nlet qualification;\n\ntry {\n  // Try to parse the output directly\n  qualification = typeof aiOutput === 'string' ? JSON.parse(aiOutput) : aiOutput;\n} catch (e) {\n  // If parsing fails, try to extract JSON from markdown code blocks\n  const jsonMatch = aiOutput.match(/\\{[\\s\\S]*\\}/);\n  if (jsonMatch) {\n    qualification = JSON.parse(jsonMatch[0]);\n  } else {\n    // Default fallback\n    qualification = {\n      qualified: false,\n      score: 0,\n      reason: 'Unable to parse AI response',\n      priority: 'low',\n      recommended_action: 'follow_up_later'\n    };\n  }\n}\n\n// Combine original data with qualification\nreturn {\n  json: {\n    ...($('Extract Form Data').item.json),\n    qualification: qualification,\n    qualified: qualification.qualified,\n    score: qualification.score,\n    priority: qualification.priority,\n    reason: qualification.reason,\n    recommended_action: qualification.recommended_action\n  }\n};`
        },
        position: [1140, 400]
      }
    })
  )
  .then(
    ifBranch(
      [
        // TRUE BRANCH: Qualified leads - Schedule appointment
        node({
          type: 'n8n-nodes-base.httpRequest',
          version: 4.3,
          config: {
            name: 'Create Calendar Event',
            parameters: {
              authentication: 'none',
              method: 'POST',
              url: placeholder('Your calendar API endpoint (e.g., Calendly, Cal.com, Google Calendar)'),
              sendBody: true,
              contentType: 'json',
              specifyBody: 'json',
              jsonBody: {
                name: '={{ $json.name }}',
                email: '={{ $json.email }}',
                phone: '={{ $json.phone }}',
                company: '={{ $json.company }}',
                priority: '={{ $json.priority }}',
                notes: 'Lead Score: {{ $json.score }}\\nReason: {{ $json.reason }}\\nOriginal Message: {{ $json.message }}'
              },
              options: {}
            },
            position: [1640, 280]
          }
        })
        .then(
          node({
            type: 'n8n-nodes-base.set',
            version: 3.4,
            config: {
              name: 'Prepare Qualified Response',
              parameters: {
                mode: 'manual',
                assignments: {
                  assignments: [
                    { id: '1', name: 'status', value: 'success', type: 'string' },
                    { id: '2', name: 'message', value: 'Thank you for your interest! You\'ve been qualified for a consultation. Please check your email for calendar booking details.', type: 'string' },
                    { id: '3', name: 'qualified', value: true, type: 'boolean' },
                    { id: '4', name: 'priority', value: '={{ $json.priority }}', type: 'string' },
                    { id: '5', name: 'booking_link', value: '={{ $json.booking_url || "Check your email" }}', type: 'string' }
                  ]
                }
              },
              position: [1940, 280]
            }
          })
        ),
        // FALSE BRANCH: Not qualified - Send info packet
        node({
          type: 'n8n-nodes-base.set',
          version: 3.4,
          config: {
            name: 'Prepare Standard Response',
            parameters: {
              mode: 'manual',
              assignments: {
                assignments: [
                  { id: '1', name: 'status', value: 'received', type: 'string' },
                  { id: '2', name: 'message', value: 'Thank you for your interest! We\'ve received your submission and will review it shortly. You\'ll receive more information via email within 24 hours.', type: 'string' },
                  { id: '3', name: 'qualified', value: false, type: 'boolean' },
                  { id: '4', name: 'score', value: '={{ $json.score }}', type: 'number' },
                  { id: '5', name: 'next_steps', value: 'Our team will review your submission and follow up accordingly.', type: 'string' }
                ]
              }
            },
            position: [1640, 520]
          }
        })
        .then(
          node({
            type: 'n8n-nodes-base.httpRequest',
            version: 4.3,
            config: {
              name: 'Send Info Email',
              parameters: {
                authentication: 'none',
                method: 'POST',
                url: placeholder('Your email service API endpoint (e.g., SendGrid, Mailgun)'),
                sendBody: true,
                contentType: 'json',
                specifyBody: 'json',
                jsonBody: {
                  to: '={{ $json.email }}',
                  subject: 'Thank you for your interest',
                  body: 'Hi {{ $json.name }},\\n\\nThank you for reaching out. We\'ve received your inquiry and our team will review it.\\n\\nBased on your submission, we\'ll follow up with you soon with more information about our services.\\n\\nBest regards,\\nThe Team'
                },
                options: {}
              },
              position: [1940, 520]
            }
          })
        )
      ],
      {
        name: 'Is Qualified?',
        parameters: {
          conditions: {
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
      }
    )
  )
  .then(
    node({
      type: 'n8n-nodes-base.httpRequest',
      version: 4.3,
      config: {
        name: 'Respond to Webhook',
        parameters: {
          authentication: 'none',
          method: 'POST',
          url: '={{ $execution.resumeUrl }}',
          sendBody: true,
          contentType: 'json',
          specifyBody: 'json',
          jsonBody: {
            status: '={{ $json.status }}',
            message: '={{ $json.message }}',
            qualified: '={{ $json.qualified }}'
          },
          options: {}
        },
        position: [2240, 400]
      }
    })
  )
  .add(
    sticky(
      '## 🎯 AI Lead Qualification Workflow\n\n**Process:**\n1. Receive form submission via webhook\n2. Extract and structure form data\n3. AI analyzes lead quality\n4. Route based on qualification\n5. Qualified → Schedule appointment\n6. Not qualified → Send info packet\n\n**Configuration Needed:**\n- OpenAI API credentials\n- Calendar API endpoint\n- Email service API endpoint',
      {
        color: 5,
        position: [240, 80],
        width: 400,
        height: 220
      }
    )
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true
  });