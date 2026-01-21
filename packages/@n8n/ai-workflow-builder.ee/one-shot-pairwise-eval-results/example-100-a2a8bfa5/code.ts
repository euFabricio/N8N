return workflow('email-checkin-workflow', 'Email Check-in with CSV Lookup')
  .add(
    trigger({
      type: 'n8n-nodes-base.formTrigger',
      version: 2.5,
      config: {
        name: 'Email Entry Form',
        parameters: {
          formTitle: 'Check-in',
          formDescription: 'Please enter your email address to check in',
          formFields: {
            values: [
              {
                fieldLabel: 'Email Address',
                fieldType: 'email',
                requiredField: true
              }
            ]
          },
          options: {}
        },
        position: [240, 300]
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
        position: [540, 300]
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
      qrCodeUrl: matchedRow['QR code'] || matchedRow['qr_code'] || matchedRow.qrCode,
      matchedData: matchedRow
    }
  }];
} else {
  // No match - return flag for no match
  return [{
    json: {
      emailFound: false,
      email: submittedEmail
    }
  }];
}`
        },
        position: [840, 300]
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
            name: 'Check-in via QR URL',
            parameters: {
              method: 'GET',
              url: '={{ $json.qrCodeUrl }}',
              options: {}
            },
            position: [1240, 200]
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
              formTitle: 'Email Not Found',
              formDescription: '<p>Your email address was not found in our list.</p><p>Please provide your information to register:</p>',
              formFields: {
                values: [
                  {
                    fieldLabel: 'First Name',
                    fieldType: 'text',
                    requiredField: true
                  },
                  {
                    fieldLabel: 'Last Name',
                    fieldType: 'text',
                    requiredField: true
                  },
                  {
                    fieldLabel: 'Email',
                    fieldType: 'email',
                    requiredField: true,
                    defaultValue: '={{ $json.email }}'
                  },
                  {
                    fieldLabel: 'Action',
                    fieldType: 'dropdown',
                    requiredField: true,
                    fieldOptions: {
                      values: [
                        {
                          option: 'Register with this information'
                        },
                        {
                          option: 'Try a different email address'
                        }
                      ]
                    }
                  }
                ]
              },
              options: {}
            },
            position: [1240, 400]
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
        position: [1040, 300]
      }
    )
  );