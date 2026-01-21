return workflow('check-in-form', 'Event Check-In System')
  // Initial email entry form
  .add(
    trigger({
      type: 'n8n-nodes-base.formTrigger',
      version: 2.5,
      config: {
        name: 'Email Entry Form',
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
    // Read the CSV file from disk
    .then(node({
      type: 'n8n-nodes-base.readWriteFile',
      version: 1.1,
      config: {
        name: 'Read Attendee List CSV',
        parameters: {
          operation: 'read',
          fileSelector: placeholder('Path to your CSV file (e.g., /data/attendees.csv)'),
          options: {}
        },
        position: [540, 300]
      }
    }))
    // Extract CSV data to JSON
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
    // Search for email in CSV data
    .then(node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Find Email in List',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Get the submitted email from the form
const submittedEmail = $input.first().formData['Email Address'].toLowerCase();

// Get all CSV rows
const csvData = $input.all();

// Search for matching email in CSV
let foundAttendee = null;
for (const row of csvData) {
  if (row.json.email && row.json.email.toLowerCase() === submittedEmail) {
    foundAttendee = row.json;
    break;
  }
}

// Return result with found status
return [{
  json: {
    submittedEmail: submittedEmail,
    found: foundAttendee !== null,
    attendeeData: foundAttendee,
    qrCodeUrl: foundAttendee ? foundAttendee['QR code'] : null
  }
}];`
        },
        position: [1140, 300]
      }
    }))
  )
  // Branch based on whether email was found
  .then(ifBranch([
    // TRUE BRANCH: Email found - call QR code URL for check-in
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
          respondWith: 'text',
          responseBody: '✅ Check-in successful! Welcome to the event.',
          options: {
            responseCode: 200
          }
        },
        position: [2040, 200]
      }
    })),
    // FALSE BRANCH: Email not found - show self-registration form
    node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Prepare Registration Form',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              {
                id: 'email',
                name: 'email',
                value: '={{ $json.submittedEmail }}',
                type: 'string'
              }
            ]
          }
        },
        position: [1740, 400]
      }
    })
    .then(node({
      type: 'n8n-nodes-base.respondToWebhook',
      version: 1.5,
      config: {
        name: 'Not Found - Registration Form',
        parameters: {
          respondWith: 'html',
          responseBody: `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Not on Guest List</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
      max-width: 500px;
      margin: 50px auto;
      padding: 20px;
      background: #f5f5f5;
    }
    .container {
      background: white;
      padding: 30px;
      border-radius: 8px;
      box-shadow: 0 2px 4px rgba(0,0,0,0.1);
    }
    h1 {
      color: #e74c3c;
      margin-top: 0;
    }
    p {
      color: #555;
      line-height: 1.6;
    }
    .email {
      background: #f8f9fa;
      padding: 10px;
      border-radius: 4px;
      font-family: monospace;
      margin: 15px 0;
    }
    .form-group {
      margin: 20px 0;
    }
    label {
      display: block;
      margin-bottom: 5px;
      color: #333;
      font-weight: 500;
    }
    input[type="text"],
    input[type="email"] {
      width: 100%;
      padding: 10px;
      border: 1px solid #ddd;
      border-radius: 4px;
      font-size: 14px;
      box-sizing: border-box;
    }
    .button-group {
      display: flex;
      gap: 10px;
      margin-top: 25px;
    }
    button {
      flex: 1;
      padding: 12px 20px;
      border: none;
      border-radius: 4px;
      font-size: 14px;
      cursor: pointer;
      font-weight: 500;
    }
    .btn-primary {
      background: #3498db;
      color: white;
    }
    .btn-primary:hover {
      background: #2980b9;
    }
    .btn-secondary {
      background: #95a5a6;
      color: white;
    }
    .btn-secondary:hover {
      background: #7f8c8d;
    }
  </style>
</head>
<body>
  <div class="container">
    <h1>❌ Not on Guest List</h1>
    <p>The email address you entered is not on our attendee list:</p>
    <div class="email">{{ $json.email }}</div>
    
    <p><strong>Would you like to self-register?</strong></p>
    
    <form id="registrationForm">
      <div class="form-group">
        <label for="firstName">First Name *</label>
        <input type="text" id="firstName" name="firstName" required>
      </div>
      
      <div class="form-group">
        <label for="lastName">Last Name *</label>
        <input type="text" id="lastName" name="lastName" required>
      </div>
      
      <div class="form-group">
        <label for="email">Email</label>
        <input type="email" id="email" name="email" value="{{ $json.email }}" readonly>
      </div>
      
      <div class="button-group">
        <button type="button" class="btn-secondary" onclick="window.location.reload()">← Try Another Email</button>
        <button type="submit" class="btn-primary">Register →</button>
      </div>
    </form>
  </div>
  
  <script>
    document.getElementById('registrationForm').addEventListener('submit', function(e) {
      e.preventDefault();
      const formData = new FormData(e.target);
      const data = Object.fromEntries(formData);
      
      // Here you would typically send this to your registration endpoint
      alert('Registration submitted for: ' + data.firstName + ' ' + data.lastName + '\nEmail: ' + data.email + '\n\nNote: Connect this to your registration system.');
      
      // For now, just show success message
      document.querySelector('.container').innerHTML = '<h1 style="color: #27ae60;">✅ Registration Submitted</h1><p>Thank you for registering! Please check with event staff.</p>';
    });
  </script>
</body>
</html>`,
          options: {
            responseCode: 200
          }
        },
        position: [2040, 400]
      }
    }))
  ], {
    name: 'Email Found?',
    parameters: {
      conditions: {
        options: {
          caseSensitive: false,
          leftValue: '',
          typeValidation: 'strict'
        },
        conditions: [
          {
            leftValue: '={{ $json.found }}',
            rightValue: true,
            operator: {
              type: 'boolean',
              operation: 'true'
            }
          }
        ]
      }
    },
    position: [1440, 300]
  }));