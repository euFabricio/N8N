return workflow('3d-avatar-generator', '3D Avatar Model Generator')
  .add(
    trigger({
      type: 'n8n-nodes-base.webhook',
      version: 2.1,
      config: {
        name: 'Receive User Photo',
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
                value: '={{ $json.body.photo_url || $json.photo_url }}',
                type: 'string'
              },
              {
                id: 'user_id',
                name: 'userId',
                value: '={{ $json.body.user_id || $json.user_id || "anonymous" }}',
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
        name: 'Call Banana 3D Model API',
        parameters: {
          authentication: 'none',
          method: 'POST',
          url: placeholder('Your Banana API endpoint URL (e.g., https://api.banana.dev/start/v4)'),
          sendHeaders: true,
          specifyHeaders: 'keypair',
          headerParameters: {
            parameters: [
              {
                name: 'Content-Type',
                value: 'application/json'
              },
              {
                name: 'Authorization',
                value: placeholder('Your Banana API Key (format: Bearer YOUR_API_KEY)')
              }
            ]
          },
          sendBody: true,
          contentType: 'json',
          specifyBody: 'json',
          jsonBody: {
            apiKey: placeholder('Your Banana API Key'),
            modelKey: placeholder('Your Banana Model Key for 3D avatar generation'),
            modelInputs: {
              imageUrl: '={{ $json.photoUrl }}',
              userId: '={{ $json.userId }}',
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
        position: [840, 300]
      }
    })
  )
  .then(
    ifBranch(
      [
        // True branch: Success - format and return the 3D model
        node({
          type: 'n8n-nodes-base.set',
          version: 3.4,
          config: {
            name: 'Format Success Response',
            parameters: {
              mode: 'manual',
              assignments: {
                assignments: [
                  {
                    id: 'status',
                    name: 'status',
                    value: 'success',
                    type: 'string'
                  },
                  {
                    id: 'model_url',
                    name: 'modelUrl',
                    value: '={{ $json.modelOutputs.modelUrl || $json.output }}',
                    type: 'string'
                  },
                  {
                    id: 'model_id',
                    name: 'modelId',
                    value: '={{ $json.id || $json.callID }}',
                    type: 'string'
                  },
                  {
                    id: 'user_id',
                    name: 'userId',
                    value: '={{ $("Extract Photo Data").item.json.userId }}',
                    type: 'string'
                  },
                  {
                    id: 'message',
                    name: 'message',
                    value: '3D avatar model generated successfully',
                    type: 'string'
                  }
                ]
              }
            },
            position: [1440, 200]
          }
        }),
        // False branch: Error - format error response
        node({
          type: 'n8n-nodes-base.set',
          version: 3.4,
          config: {
            name: 'Format Error Response',
            parameters: {
              mode: 'manual',
              assignments: {
                assignments: [
                  {
                    id: 'status',
                    name: 'status',
                    value: 'error',
                    type: 'string'
                  },
                  {
                    id: 'error_message',
                    name: 'errorMessage',
                    value: '={{ $json.message || $json.error || "Failed to generate 3D model" }}',
                    type: 'string'
                  },
                  {
                    id: 'user_id',
                    name: 'userId',
                    value: '={{ $("Extract Photo Data").item.json.userId }}',
                    type: 'string'
                  }
                ]
              }
            },
            position: [1440, 400]
          }
        })
      ],
      {
        name: 'Check API Response',
        parameters: {
          conditions: {
            conditions: [
              {
                leftValue: '={{ $json.finished !== undefined ? $json.finished : ($json.modelOutputs !== undefined || $json.output !== undefined) }}',
                rightValue: true,
                operator: { type: 'boolean', operation: 'equals' }
              }
            ]
          }
        },
        position: [1140, 300]
      }
    )
  )
  .then(
    node({
      type: 'n8n-nodes-base.respondToWebhook',
      version: 1.5,
      config: {
        name: 'Return Response',
        parameters: {
          responseDataSource: 'set',
          responseBody: '={{ $json }}',
          options: {
            responseHeaders: {
              entries: [
                {
                  name: 'Content-Type',
                  value: 'application/json'
                }
              ]
            },
            responseCode: '={{ $json.status === "success" ? 200 : 500 }}'
          }
        },
        position: [1740, 300]
      }
    })
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true,
    executionTimeout: 300
  });