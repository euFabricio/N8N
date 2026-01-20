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
          responseMode: 'responseNode'
        },
        position: [240, 300]
      }
    })
  )
  .then(
    ifBranch([
      // True branch: Valid image - analyze with Gemini
      node({
        type: '@n8n/n8n-nodes-langchain.googleGemini',
        version: 1.1,
        config: {
          name: 'Analyze Wound Image',
          parameters: {
            resource: 'image',
            operation: 'analyze',
            modelId: { __rl: true, mode: 'list', value: 'gemini-1.5-flash' },
            text: 'Analyze this wound image and provide a detailed assessment. Return your response as a JSON object with the following structure: { "woundType": "description of the wound type", "severity": "mild/moderate/severe", "characteristics": "key visual characteristics observed", "careRecommendations": "specific wound care recommendations appropriate for this type of wound" }. Be thorough and professional in your analysis.',
            inputType: 'binary',
            binaryPropertyName: 'data',
            simplify: true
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
              }
            },
            position: [1440, 200]
          }
        })
      ),
      // False branch: Invalid/missing image - return error
      node({
        type: 'n8n-nodes-base.respondToWebhook',
        version: 1.5,
        config: {
          name: 'Return Error Response',
          parameters: {
            responseDataSource: 'set',
            responseBody: {
              success: false,
              error: 'Invalid or missing image data',
              message: 'Please provide a valid wound image in the request body as binary data with the field name "data"'
            },
            options: {
              responseCode: 400
            }
          },
          position: [1140, 400]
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
              operator: { type: 'object', operation: 'notEmpty' }
            }
          ]
        }
      },
      position: [540, 300]
    })
  );