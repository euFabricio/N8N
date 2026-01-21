return workflow('eval-1768904878262-xeft4wfji', 'Email Check-In Workflow')
  .add(
    trigger({
      type: 'n8n-nodes-base.formTrigger',
      version: 2.5,
      config: {
        name: 'Email Entry Form',
        parameters: {
          formTitle: 'Check-In',
          formDescription: 'Please enter your email address to check in',
          options: {
            formFields: {
              values: [
                {
                  fieldLabel: 'Email Address',
                  fieldType: 'email',
                  requiredField: true,
                  fieldOptions: {}
                }
              ]
            }
          }
        },
        position: [240, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.extractFromFile',
      version: 1.1,
      config: {
        name: 'Extract CSV Data',
        parameters: {
          operation: 'csv',
          binaryPropertyName: placeholder('Name of binary property containing CSV file'),
          options: {
            headerRow: true
          }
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
        name: 'Search Email in CSV',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Get the email from the form submission (first item)
const submittedEmail = $input.first().email.toLowerCase().trim();

// Get all CSV rows (starting from second item onwards)
const csvData = $input.all().slice(1);

// Search for matching email in CSV
const matchedRow = csvData.find(row => {
  const csvEmail = (row.email || row.Email || '').toLowerCase().trim();
  return csvEmail === submittedEmail;
});

if (matchedRow) {
  // Match found - return the matched row with QR code URL
  return [{
    json: {
      emailFound: true,
      email: submittedEmail,
      qrCodeUrl: matchedRow['QR code'] || matchedRow['qr code'] || matchedRow.qrCode || '',
      matchedData: matchedRow
    }
  }];
} else {
  // No match - return flag indicating no match
  return [{
    json: {
      emailFound: false,
      email: submittedEmail
    }
  }];
}`
        },
        position: [840, 400]
      }
    })
  )
  .then(
    ifBranch(
      [
        // True branch: Email found - call QR code URL
        node({
          type: 'n8n-nodes-base.httpRequest',
          version: 4.3,
          config: {
            name: 'Check-In via QR URL',
            parameters: {
              method: 'GET',
              url: '={{ $json.qrCodeUrl }}',
              options: {}
            },
            position: [1240, 280]
          }
        }),
        // False branch: Email not found - show registration form
        node({
          type: 'n8n-nodes-base.form',
          version: 2.5,
          config: {
            name: 'Self-Registration Form',
            parameters: {
              operation: 'page',
              defineForm: 'fields',
              options: {
                formTitle: 'Email Not Found',
                formDescription: '<p>Your email address was not found in our list.</p><p>Please provide your information to register, or go back to try a different email address.</p>',
                formFields: {
                  values: [
                    {
                      fieldLabel: 'First Name',
                      fieldType: 'text',
                      requiredField: true,
                      fieldOptions: {}
                    },
                    {
                      fieldLabel: 'Last Name',
                      fieldType: 'text',
                      requiredField: true,
                      fieldOptions: {}
                    },
                    {
                      fieldLabel: 'Email',
                      fieldType: 'email',
                      requiredField: true,
                      fieldOptions: {
                        defaultValue: '={{ $json.email }}'
                      }
                    }
                  ]
                },
                formSubmitButtonLabel: 'Register',
                formResetButtonLabel: 'Try Different Email'
              }
            },
            position: [1240, 520]
          }
        })
      ],
      {
        name: 'Email Found?',
        parameters: {
          conditions: {
            options: {
              caseSensitive: true,
              leftValue: '',
              typeValidation: 'strict'
            },
            conditions: [
              {
                leftValue: '={{ $json.emailFound }}',
                rightValue: true,
                operator: {
                  type: 'boolean',
                  operation: 'equals'
                }
              }
            ]
          }
        },
        position: [1040, 400]
      }
    )
  )
  .add(
    sticky('## Email Check-In Workflow\n\n**Flow:**\n1. User enters email in form\n2. CSV file is read and parsed\n3. Email is searched in CSV data\n4. If found → Call QR code URL for check-in\n5. If not found → Show registration form\n\n**Note:** Make sure to provide the CSV file as binary data to the Extract CSV node.', {
      color: 5,
      position: [220, 120],
      width: 400,
      height: 200
    })
  );