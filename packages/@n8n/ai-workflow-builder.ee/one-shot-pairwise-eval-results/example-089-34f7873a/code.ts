return workflow('3d-avatar-generator', '3D Avatar Model Generator')
  .add(
    trigger({
      type: 'n8n-nodes-base.formTrigger',
      version: 2.5,
      config: {
        name: 'Avatar Upload Form',
        parameters: {
          formTitle: '3D Avatar Generator',
          formDescription: 'Upload your photo to generate a personalized 3D avatar model using AI. Supported formats: JPG, PNG. Maximum file size: 10MB.',
          options: {
            formFields: {
              values: [
                {
                  fieldLabel: 'Your Photo',
                  fieldType: 'file',
                  requiredField: true,
                  fieldOptions: {
                    acceptFileTypes: '.jpg,.jpeg,.png',
                    multipleFiles: false
                  }
                },
                {
                  fieldLabel: 'Your Name',
                  fieldType: 'text',
                  requiredField: true,
                  placeholder: 'Enter your name for the avatar'
                },
                {
                  fieldLabel: 'Email (for delivery)',
                  fieldType: 'email',
                  requiredField: true,
                  placeholder: 'your@email.com'
                }
              ]
            },
            respondWithOptions: {
              respondWith: 'text',
              responseMessage: 'Thank you! Your 3D avatar is being generated. Please wait...'
            }
          }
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
              {
                id: 'photo_data',
                name: 'photoData',
                value: '={{ $json.data["Your Photo"] }}',
                type: 'string'
              },
              {
                id: 'user_name',
                name: 'userName',
                value: '={{ $json.data["Your Name"] }}',
                type: 'string'
              },
              {
                id: 'user_email',
                name: 'userEmail',
                value: '={{ $json.data["Email (for delivery)"] }}',
                type: 'string'
              },
              {
                id: 'timestamp',
                name: 'timestamp',
                value: '={{ $now.toISO() }}',
                type: 'string'
              }
            ]
          }
        },
        position: [540, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.httpRequest',
      version: 4.3,
      config: {
        name: 'Call Banana 3D Model API',
        parameters: {
          authentication: 'genericCredentialType',
          method: 'POST',
          url: placeholder('Banana API endpoint URL (e.g., https://api.banana.dev/v1/generate-3d)'),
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
            modelKey: placeholder('Your Banana model key'),
            modelInputs: {
              imageData: '={{ $json.photoData }}',
              userName: '={{ $json.userName }}',
              outputFormat: '3d_model',
              quality: 'high'
            }
          },
          options: {
            timeout: 120000,
            redirect: {
              redirect: {
                followRedirects: true,
                maxRedirects: 5
              }
            }
          }
        },
        credentials: {
          httpHeaderAuth: newCredential('Banana API Key')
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
        name: 'Format 3D Model Response',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              {
                id: 'model_url',
                name: 'modelUrl',
                value: '={{ $json.modelOutputs?.model_url || $json.output?.url }}',
                type: 'string'
              },
              {
                id: 'model_id',
                name: 'modelId',
                value: '={{ $json.id || $json.modelOutputs?.id }}',
                type: 'string'
              },
              {
                id: 'status',
                name: 'status',
                value: '={{ $json.status || "completed" }}',
                type: 'string'
              },
              {
                id: 'user_name',
                name: 'userName',
                value: '={{ $('Extract Form Data').item.json.userName }}',
                type: 'string'
              },
              {
                id: 'user_email',
                name: 'userEmail',
                value: '={{ $('Extract Form Data').item.json.userEmail }}',
                type: 'string'
              },
              {
                id: 'generation_time',
                name: 'generationTime',
                value: '={{ $json.processingTime || "N/A" }}',
                type: 'string'
              }
            ]
          }
        },
        position: [1140, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.respondToWebhook',
      version: 1.5,
      config: {
        name: 'Return 3D Model to User',
        parameters: {
          responseDataSource: 'set',
          responseBody: {
            success: true,
            message: 'Your 3D avatar has been generated successfully!',
            data: {
              modelUrl: '={{ $json.modelUrl }}',
              modelId: '={{ $json.modelId }}',
              userName: '={{ $json.userName }}',
              status: '={{ $json.status }}',
              generationTime: '={{ $json.generationTime }}'
            },
            instructions: 'Download your 3D model from the URL above. You can use it in various 3D applications and games.'
          },
          options: {
            responseHeaders: {
              entries: [
                {
                  name: 'Content-Type',
                  value: 'application/json'
                }
              ]
            },
            responseCode: 200
          }
        },
        position: [1440, 400]
      }
    })
  )
  .add(
    sticky('## 3D Avatar Generator Workflow\n\n**Process Flow:**\n1. User submits photo via form\n2. Extract form data (photo, name, email)\n3. Send to Banana API for 3D model generation\n4. Format and return the generated 3D model URL\n\n**Setup Required:**\n- Configure Banana API credentials\n- Set Banana API endpoint URL\n- Provide your Banana model key\n\n**Note:** Processing time may vary (30-120 seconds) depending on image complexity.', {
      color: 5,
      position: [200, 100],
      width: 400,
      height: 220
    })
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true,
    executionTimeout: 300
  });