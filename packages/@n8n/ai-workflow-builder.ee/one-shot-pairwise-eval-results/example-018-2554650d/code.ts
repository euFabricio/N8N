return workflow('3d-avatar-generator', '3D Avatar Model Generator')
  .add(
    trigger({
      type: 'n8n-nodes-base.formTrigger',
      version: 2.5,
      config: {
        name: 'Photo Upload Form',
        parameters: {
          formTitle: '3D Avatar Generator',
          formDescription: 'Upload your photo to generate a personalized 3D avatar model using AI. Supported formats: JPG, PNG. Maximum file size: 10MB.',
          options: {
            formFields: {
              values: [
                {
                  fieldLabel: 'Your Name',
                  fieldType: 'text',
                  requiredField: true
                },
                {
                  fieldLabel: 'Email Address',
                  fieldType: 'email',
                  requiredField: true
                },
                {
                  fieldLabel: 'Upload Your Photo',
                  fieldType: 'file',
                  requiredField: true,
                  acceptFileTypes: '.jpg,.jpeg,.png',
                  multipleFiles: false
                }
              ]
            },
            respondWithOptions: {
              values: {
                respondWith: 'text',
                formSubmittedText: 'Thank you! Your 3D avatar is being generated. You will receive an email with the download link shortly.'
              }
            }
          }
        },
        position: [240, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Prepare Image Data',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              {
                id: 'userName',
                name: 'userName',
                value: '={{ $json.formData["Your Name"] }}',
                type: 'string'
              },
              {
                id: 'userEmail',
                name: 'userEmail',
                value: '={{ $json.formData["Email Address"] }}',
                type: 'string'
              },
              {
                id: 'imageData',
                name: 'imageData',
                value: '={{ $json.formData["Upload Your Photo"][0] }}',
                type: 'object'
              }
            ]
          }
        },
        position: [540, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.httpRequest',
      version: 4.3,
      config: {
        name: 'Generate 3D Avatar via Banana API',
        parameters: {
          authentication: 'genericCredentialType',
          method: 'POST',
          url: placeholder('Banana API endpoint URL for 3D avatar generation'),
          sendHeaders: true,
          headerParameters: {
            parameters: [
              {
                name: 'Content-Type',
                value: 'application/json'
              }
            ]
          },
          sendBody: true,
          contentType: 'json',
          specifyBody: 'json',
          jsonBody: {
            modelInputs: {
              image: '={{ $json.imageData.data }}',
              userName: '={{ $json.userName }}'
            },
            callInputs: {
              MODEL_ID: 'banana-3d-avatar-model',
              MODEL_VERSION: 'latest'
            }
          },
          options: {
            timeout: 300000,
            response: {
              response: {
                fullResponse: false,
                responseFormat: 'json'
              }
            }
          }
        },
        credentials: {
          httpHeaderAuth: newCredential('Banana API Key')
        },
        position: [840, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Format 3D Model Response',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              {
                id: 'userName',
                name: 'userName',
                value: '={{ $json.userName }}',
                type: 'string'
              },
              {
                id: 'userEmail',
                name: 'userEmail',
                value: '={{ $json.userEmail }}',
                type: 'string'
              },
              {
                id: 'modelUrl',
                name: 'modelUrl',
                value: '={{ $json.modelOutputs.model_url }}',
                type: 'string'
              },
              {
                id: 'modelId',
                name: 'modelId',
                value: '={{ $json.id }}',
                type: 'string'
              },
              {
                id: 'status',
                name: 'status',
                value: '={{ $json.status }}',
                type: 'string'
              },
              {
                id: 'generatedAt',
                name: 'generatedAt',
                value: '={{ $now }}',
                type: 'string'
              }
            ]
          }
        },
        position: [1140, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.httpRequest',
      version: 4.3,
      config: {
        name: 'Send Email with 3D Model Link',
        parameters: {
          authentication: 'genericCredentialType',
          method: 'POST',
          url: placeholder('Email service API endpoint (e.g., SendGrid, Mailgun)'),
          sendHeaders: true,
          headerParameters: {
            parameters: [
              {
                name: 'Content-Type',
                value: 'application/json'
              }
            ]
          },
          sendBody: true,
          contentType: 'json',
          specifyBody: 'json',
          jsonBody: {
            to: '={{ $json.userEmail }}',
            from: placeholder('Your sender email address'),
            subject: 'Your 3D Avatar is Ready!',
            html: '=<h2>Hi {{ $json.userName }},</h2><p>Your 3D avatar model has been successfully generated!</p><p><strong>Download your 3D model:</strong> <a href="{{ $json.modelUrl }}">Click here to download</a></p><p>Model ID: {{ $json.modelId }}</p><p>Generated at: {{ $json.generatedAt }}</p><p>Thank you for using our 3D Avatar Generator!</p>'
          }
        },
        credentials: {
          httpHeaderAuth: newCredential('Email Service API Key')
        },
        position: [1440, 300]
      }
    })
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true
  });