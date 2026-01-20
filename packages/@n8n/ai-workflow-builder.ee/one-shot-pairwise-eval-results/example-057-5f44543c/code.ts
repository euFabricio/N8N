return workflow('check-in-form', 'Event Check-In Form')
  .add(
    trigger({
      type: 'n8n-nodes-base.formTrigger',
      version: 2.5,
      config: {
        name: 'Email Check-In Form',
        parameters: {
          formTitle: 'Event Check-In',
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
          options: {
            formSubmittedText: 'Processing your check-in...'
          }
        },
        position: [240, 300]
      }
    })
    .then(node({
      type: 'n8n-nodes-base.readWriteFile',
      version: 1.1,
      config: {
        name: 'Read Attendee CSV',
        parameters: {
          operation: 'read',
          fileSelector: placeholder('Path to your CSV file (e.g., /data/attendees.csv)'),
          options: {}
        },
        position: [540, 300]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.extractFromFile',
      version: 1.1,
      config: {
        name: 'Parse CSV',
        parameters: {
          operation: 'csv',
          binaryPropertyName: 'data',
          options: {
            headerRow: true
          }
        },
        position: [840, 300]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Search Email in CSV',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Get the email from the form submission (first item)
const submittedEmail = $input.first().email.toLowerCase();

// Get all CSV rows (skip first item which is the form data)
const csvData = $input.all().slice(1);

// Search for matching email
const match = csvData.find(row => 
  row.email && row.email.toLowerCase() === submittedEmail
);

if (match) {
  // Email found - return the QR code URL and user info
  return [{
    json: {
      found: true,
      email: submittedEmail,
      qrCodeUrl: match['QR code'] || match.qrCode || match.qr_code,
      firstName: match.firstName || match.first_name || '',
      lastName: match.lastName || match.last_name || ''
    }
  }];
} else {
  // Email not found
  return [{
    json: {
      found: false,
      email: submittedEmail
    }
  }];
}`
        },
        position: [1140, 300]
      }
    }))
  )
  .then(ifBranch([
    // True branch: Email found - call QR code URL
    node({
      type: 'n8n-nodes-base.httpRequest',
      version: 4.3,
      config: {
        name: 'Call Check-In URL',
        parameters: {
          method: 'GET',
          url: '={{ $json.qrCodeUrl }}',
          options: {
            timeout: 10000
          }
        },
        position: [1740, 200]
      }
    })
    .then(node({
      type: 'n8n-nodes-base.respondToWebhook',
      version: 1.5,
      config: {
        name: 'Success Response',
        parameters: {
          respondWith: 'json',
          responseBody: {
            success: true,
            message: '✅ Check-in successful! Welcome {{ $(\'Search Email in CSV\').item.json.firstName }} {{ $(\'Search Email in CSV\').item.json.lastName }}!',
            email: '={{ $(\'Search Email in CSV\').item.json.email }}'
          },
          options: {
            responseCode: 200
          }
        },
        position: [2040, 200]
      }
    })),
    // False branch: Email not found - show registration form
    node({
      type: 'n8n-nodes-base.respondToWebhook',
      version: 1.5,
      config: {
        name: 'Not Found Response',
        parameters: {
          respondWith: 'json',
          responseBody: {
            success: false,
            message: '❌ Email not found on the attendee list.',
            email: '={{ $json.email }}',
            action: 'register',
            prompt: 'Would you like to self-register? Please provide your first and last name, or go back to try another email.'
          },
          options: {
            responseCode: 404
          }
        },
        position: [1740, 400]
      }
    })
  ], {
    name: 'Email Found?',
    parameters: {
      conditions: {
        options: {
          caseSensitive: true,
          leftValue: '',
          typeValidation: 'strict'
        },
        conditions: [{
          leftValue: '={{ $json.found }}',
          rightValue: true,
          operator: { type: 'boolean', operation: 'true' }
        }]
      }
    },
    position: [1440, 300]
  }));