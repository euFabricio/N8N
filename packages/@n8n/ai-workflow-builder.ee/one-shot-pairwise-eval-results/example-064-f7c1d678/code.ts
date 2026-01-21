return workflow('3d-avatar-generator', '3D Avatar Model Generator')
  .add(
    trigger({
      type: 'n8n-nodes-base.webhook',
      version: 2.1,
      config: {
        name: 'Receive Photo',
        parameters: {
          httpMethod: 'POST',
          path: 'generate-avatar',
          responseMode: 'responseNode',
          options: {
            rawBody: false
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
        name: 'Extract Photo Data',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              {
                id: 'photo_url',
                name: 'photoUrl',
                value: '={{ $json.body.photoUrl || $json.photoUrl }}',
                type: 'string'
              },
              {
                id: 'user_id',
                name: 'userId',
                value: '={{ $json.body.userId || $json.userId || "anonymous" }}',
                type: 'string'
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
        name: 'Generate 3D Avatar with Banana',
        parameters: {
          authentication: 'none',
          method: 'POST',
          url: placeholder('Your Banana.dev API endpoint URL (e.g., https://api.banana.dev/v1/models/your-model-key)'),
          sendHeaders: true,
          specifyHeaders: 'keypair',
          headerParameters: {
            parameters: [
              {
                name: 'Authorization',
                value: placeholder('Your Banana.dev API key (format: Bearer YOUR_API_KEY)')
              },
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
              imageUrl: '={{ $json.photoUrl }}',
              userId: '={{ $json.userId }}'
            },
            callInputs: {
              MODEL_ID: placeholder('Your 3D model ID'),
              outputFormat: '3d_model'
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
        position: [840, 300],
        notes: 'Sends the user photo to Banana.dev API to generate a 3D avatar model. Configure your Banana.dev model endpoint and API key.'
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Format Response',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              {
                id: 'success',
                name: 'success',
                value: true,
                type: 'boolean'
              },
              {
                id: 'model_url',
                name: 'modelUrl',
                value: '={{ $json.modelOutputs.model_url || $json.outputs?.model_url || $json.model_url }}',
                type: 'string'
              },
              {
                id: 'user_id',
                name: 'userId',
                value: '={{ $json.userId || $('Extract Photo Data').item.json.userId }}',
                type: 'string'
              },
              {
                id: 'message',
                name: 'message',
                value: '3D avatar model generated successfully',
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
        position: [1140, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.respondToWebhook',
      version: 1.5,
      config: {
        name: 'Return 3D Model',
        parameters: {
          responseDataSource: 'set',
          responseBody: {
            success: '={{ $json.success }}',
            modelUrl: '={{ $json.modelUrl }}',
            userId: '={{ $json.userId }}',
            message: '={{ $json.message }}',
            timestamp: '={{ $json.timestamp }}'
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
        position: [1440, 300]
      }
    })
  )
  .settings({
    timezone: 'UTC',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true,
    executionTimeout: 180
  });