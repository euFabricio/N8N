return workflow('wound-analysis', 'Wound Image Analysis API')
  .add(
    trigger({
      type: 'n8n-nodes-base.webhook',
      version: 2.1,
      config: {
        name: 'Receive Wound Image',
        parameters: {
          httpMethod: 'POST',
          path: 'wound-analysis',
          responseMode: 'responseNode',
          authentication: 'none'
        },
        position: [240, 300]
      }
    })
  )
  .then(
    ifBranch([
      // True branch: Image is present and valid
      node({
        type: '@n8n/n8n-nodes-langchain.googleGemini',
        version: 1.1,
        config: {
          name: 'Analyze Wound Image',
          parameters: {
            resource: 'image',
            operation: 'analyze',
            modelId: { __rl: true, mode: 'list', value: 'gemini-1.5-flash' },
            text: 'Analyze this wound image and provide a detailed assessment. Return your response in the following JSON structure:\n\n{\n  "woundType": "description of the wound type detected",\n  "severity": "mild/moderate/severe",\n  "characteristics": "key visual characteristics observed",\n  "careRecommendations": [\n    "specific care recommendation 1",\n    "specific care recommendation 2",\n    "specific care recommendation 3"\n  ],\n  "warningSignsToMonitor": [\n    "warning sign 1",\n    "warning sign 2"\n  ],\n  "seekMedicalAttention": "yes/no and explanation"\n}\n\nBe thorough and specific in your analysis and recommendations.',
            inputType: 'binary',
            binaryPropertyName: 'data',
            simplify: true,
            options: {
              temperature: 0.3,
              maxTokens: 2000
            }
          },
          credentials: {
            googlePalmApi: newCredential('Google Gemini API')
          },
          position: [1140, 200]
        }
      })
      .then(
        node({
          type: 'n8n-nodes-base.respondToWebhook',
          version: 1.5,
          config: {
            name: 'Return Analysis Results',
            parameters: {
              responseDataSource: 'set',
              responseBody: {
                success: true,
                analysis: '={{ $json.message }}',
                timestamp: '={{ $now.toISO() }}'
              },
              options: {
                responseCode: 200,
                responseHeaders: {
                  entries: [
                    {
                      name: 'Content-Type',
                      value: 'application/json'
                    }
                  ]
                }
              }
            },
            position: [1440, 200]
          }
        })
      ),
      // False branch: Image is missing or invalid
      node({
        type: 'n8n-nodes-base.respondToWebhook',
        version: 1.5,
        config: {
          name: 'Return Error',
          parameters: {
            responseDataSource: 'set',
            responseBody: {
              success: false,
              error: 'Missing or invalid image data',
              message: 'Please provide a valid wound image in the request body. The image should be sent as binary data with the field name "data".',
              timestamp: '={{ $now.toISO() }}'
            },
            options: {
              responseCode: 400,
              responseHeaders: {
                entries: [
                  {
                    name: 'Content-Type',
                    value: 'application/json'
                  }
                ]
              }
            }
          },
          position: [840, 400]
        }
      })
    ], {
      name: 'Check Image Present',
      parameters: {
        conditions: {
          options: {
            caseSensitive: true,
            leftValue: '',
            typeValidation: 'strict'
          },
          conditions: [
            {
              leftValue: '={{ $binary.data }}',
              rightValue: '',
              operator: {
                type: 'object',
                operation: 'notEmpty'
              }
            }
          ]
        }
      },
      position: [540, 300]
    })
  );