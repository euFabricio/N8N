return workflow('multi-step-form', 'Multi-Step Hackmation Form')
  // Step 1: Initial question about participation
  .add(trigger({
    type: 'n8n-nodes-base.formTrigger',
    version: 2.5,
    config: {
      name: 'Form Step 1: Participation',
      position: [240, 300],
      parameters: {
        formTitle: 'Hackmation Survey - Step 1',
        formDescription: 'Tell us about your hackmation experience',
        options: {
          formFields: {
            values: [
              {
                fieldLabel: 'Did you take part in the hackmation?',
                fieldType: 'dropdown',
                requiredField: true,
                fieldOptions: {
                  values: [
                    { option: 'Yes' },
                    { option: 'No' }
                  ]
                }
              }
            ]
          }
        }
      }
    }
  }))
  // Fetch projects from Notion database for use in later form steps
  .then(node({
    type: 'n8n-nodes-base.notion',
    version: 2.2,
    config: {
      name: 'Get Projects from Notion',
      position: [540, 300],
      parameters: {
        resource: 'databasePage',
        operation: 'getAll',
        databaseId: placeholder('Your Notion Database ID'),
        returnAll: true,
        simple: true
      },
      credentials: {
        notionApi: newCredential('Notion API')
      }
    }
  }))
  // Transform Notion pages into dropdown options
  .then(node({
    type: 'n8n-nodes-base.code',
    version: 2,
    config: {
      name: 'Format Project Options',
      position: [840, 300],
      parameters: {
        mode: 'runOnceForAllItems',
        language: 'javaScript',
        jsCode: `// Get the participation answer from the form trigger
const participationAnswer = $input.first().submitted_at ? $('Form Step 1: Participation').json['Did you take part in the hackmation?'] : null;

// Get all Notion pages and extract their titles
const notionPages = $input.all();
const projectOptions = notionPages
  .filter(page => page.name) // Filter out items without names
  .map(page => ({
    option: page.name
  }));

// Return the formatted data
return [{
  json: {
    participationAnswer: participationAnswer,
    projectOptions: projectOptions,
    formData: $('Form Step 1: Participation').json
  }
}];`
      }
    }
  }))
  // Conditional routing based on participation answer
  .then(ifBranch([
    // TRUE BRANCH: User participated - show Step 2
    node({
      type: 'n8n-nodes-base.formTrigger',
      version: 2.5,
      config: {
        name: 'Form Step 2: Participant Details',
        position: [1140, 200],
        parameters: {
          formTitle: 'Hackmation Survey - Step 2',
          formDescription: 'Tell us about your project experience',
          options: {
            formFields: {
              values: [
                {
                  fieldLabel: 'How much did you enjoy the hackmation?',
                  fieldType: 'dropdown',
                  requiredField: true,
                  fieldOptions: {
                    values: [
                      { option: '1 - Not at all' },
                      { option: '2 - A little' },
                      { option: '3 - Moderately' },
                      { option: '4 - Very much' },
                      { option: '5 - Extremely' }
                    ]
                  }
                },
                {
                  fieldLabel: 'Which project did you work on?',
                  fieldType: 'dropdown',
                  requiredField: true,
                  fieldOptions: {
                    values: '={{ $json.projectOptions }}'
                  }
                },
                {
                  fieldLabel: 'To release an MVP of your project, how many days/weeks of how many people\'s time would be required?',
                  fieldType: 'textarea',
                  requiredField: true,
                  placeholder: 'E.g. 1 FE, 1 BE - 2 weeks each'
                }
              ]
            }
          }
        }
      }
    }),
    // FALSE BRANCH: User did not participate - show Step 3
    node({
      type: 'n8n-nodes-base.formTrigger',
      version: 2.5,
      config: {
        name: 'Form Step 3: Non-Participant',
        position: [1140, 400],
        parameters: {
          formTitle: 'Hackmation Survey - Step 3',
          formDescription: 'Tell us your favorite project',
          options: {
            formFields: {
              values: [
                {
                  fieldLabel: 'Which was your favourite hackmation project?',
                  fieldType: 'dropdown',
                  requiredField: true,
                  fieldOptions: {
                    values: '={{ $json.projectOptions }}'
                  }
                }
              ]
            }
          }
        }
      }
    })
  ], {
    name: 'Check Participation',
    position: [1140, 300],
    parameters: {
      conditions: {
        options: {
          caseSensitive: true,
          leftValue: '',
          typeValidation: 'strict'
        },
        conditions: [{
          leftValue: '={{ $json.participationAnswer }}',
          rightValue: 'Yes',
          operator: {
            type: 'string',
            operation: 'equals'
          }
        }]
      }
    }
  }))
  // Merge both branches back together
  .then(node({
    type: 'n8n-nodes-base.set',
    version: 3.4,
    config: {
      name: 'Prepare Data for Sheets',
      position: [1440, 300],
      parameters: {
        mode: 'manual',
        assignments: {
          assignments: [
            {
              id: 'timestamp',
              name: 'Timestamp',
              value: '={{ $now.toISO() }}',
              type: 'string'
            },
            {
              id: 'participated',
              name: 'Participated',
              value: '={{ $(\'Format Project Options\').item.json.participationAnswer }}',
              type: 'string'
            },
            {
              id: 'enjoyment',
              name: 'Enjoyment Rating',
              value: '={{ $json[\'How much did you enjoy the hackmation?\'] || "N/A" }}',
              type: 'string'
            },
            {
              id: 'workedOnProject',
              name: 'Worked On Project',
              value: '={{ $json[\'Which project did you work on?\'] || "N/A" }}',
              type: 'string'
            },
            {
              id: 'mvpEstimate',
              name: 'MVP Time Estimate',
              value: '={{ $json[\'To release an MVP of your project, how many days/weeks of how many people\\\'s time would be required?\'] || "N/A" }}',
              type: 'string'
            },
            {
              id: 'favoriteProject',
              name: 'Favorite Project',
              value: '={{ $json[\'Which was your favourite hackmation project?\'] || "N/A" }}',
              type: 'string'
            }
          ]
        },
        options: {}
      }
    }
  }))
  // Write to Google Sheets
  .then(node({
    type: 'n8n-nodes-base.googleSheets',
    version: 4.7,
    config: {
      name: 'Write to Google Sheets',
      position: [1740, 300],
      parameters: {
        resource: 'sheet',
        operation: 'append',
        documentId: {
          __rl: true,
          mode: 'list',
          value: '',
          cachedResultName: placeholder('Select your Google Sheet')
        },
        sheetName: placeholder('Sheet name (e.g., Sheet1)'),
        options: {
          useAppend: true
        }
      },
      credentials: {
        googleSheetsOAuth2Api: newCredential('Google Sheets OAuth2')
      }
    }
  }));