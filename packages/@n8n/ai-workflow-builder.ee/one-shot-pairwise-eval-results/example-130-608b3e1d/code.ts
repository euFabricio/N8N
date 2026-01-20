return workflow('eval-1768907037409-godlq3ows', 'Wound Analysis AI')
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
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Validate Image',
        parameters: {
          mode: 'runOnceForAllItems',
          language: 'javaScript',
          jsCode: `// Check if image data exists in the request
const items = $input.all();

if (!items || items.length === 0) {
  return [{
    json: {
      hasImage: false,
      error: 'No data received'
    }
  }];
}

const item = items[0];
const body = item.body || {};
const binary = item.binary || {};

// Check for image in binary data or base64 in body
const hasBinaryImage = Object.keys(binary).some(key => 
  binary[key]?.mimeType?.startsWith('image/')
);

const hasBase64Image = body.image || body.imageData || body.file;

if (!hasBinaryImage && !hasBase64Image) {
  return [{
    json: {
      hasImage: false,
      error: 'No image found in request. Please upload an image file or provide base64 image data.',
      receivedData: Object.keys(body)
    }
  }];
}

// Pass through the original data with validation flag
return [{
  json: {
    hasImage: true,
    originalBody: body,
    hasBinary: hasBinaryImage
  },
  binary: binary
}];`
        },
        position: [540, 300]
      }
    })
  )
  .then(
    ifBranch([
      // True branch: Image exists - analyze with Gemini
      node({
        type: '@n8n/n8n-nodes-langchain.agent',
        version: 3.1,
        config: {
          name: 'Analyze Wound with Gemini',
          parameters: {
            text: `You are a medical wound analysis assistant. Analyze the provided wound image and provide:

1. **Wound Type**: Identify the type of wound (e.g., abrasion, laceration, puncture, burn, pressure ulcer, surgical wound, etc.)
2. **Severity Assessment**: Describe the severity (minor, moderate, severe)
3. **Visual Observations**: Note key characteristics like size, depth, color, presence of infection signs, drainage, etc.
4. **Care Recommendations**: Provide clear, step-by-step wound care recommendations appropriate for this wound type
5. **When to Seek Medical Help**: Specify warning signs that require professional medical attention

IMPORTANT: Return your response in the following JSON format:
{
  "woundType": "type of wound",
  "severity": "minor/moderate/severe",
  "observations": "detailed visual observations",
  "careRecommendations": [
    "Step 1: ...",
    "Step 2: ...",
    "Step 3: ..."
  ],
  "seekMedicalHelp": [
    "Warning sign 1",
    "Warning sign 2"
  ],
  "disclaimer": "This is an AI analysis and not a substitute for professional medical advice. Please consult a healthcare provider for proper diagnosis and treatment."
}

Analyze the wound image now.`,
            options: {
              systemMessage: 'You are a medical AI assistant specialized in wound assessment. Always provide structured, clear, and actionable recommendations. Include appropriate medical disclaimers.'
            }
          },
          subnodes: {
            model: languageModel({
              type: '@n8n/n8n-nodes-langchain.lmChatGoogleGemini',
              version: 1,
              config: {
                name: 'Gemini Vision Model',
                parameters: {
                  modelName: 'gemini-2.0-flash-exp',
                  options: {
                    temperature: 0.3,
                    maxTokens: 2000
                  }
                },
                credentials: {
                  googlePalmApi: newCredential('Google Gemini API')
                }
              }
            })
          },
          position: [1140, 200]
        }
      }),
      // False branch: No image - return error
      node({
        type: 'n8n-nodes-base.code',
        version: 2,
        config: {
          name: 'Format Error Response',
          parameters: {
            mode: 'runOnceForAllItems',
            language: 'javaScript',
            jsCode: `const item = $input.first();

return [{
  json: {
    success: false,
    error: item.error || 'Invalid request',
    message: 'Please provide a valid wound image for analysis',
    receivedFields: item.receivedData || []
  }
}];`
          },
          position: [1140, 400]
        }
      })
    ], {
      name: 'Has Valid Image?',
      parameters: {
        conditions: {
          options: {
            caseSensitive: true,
            leftValue: '',
            typeValidation: 'strict'
          },
          conditions: [{
            leftValue: '={{ $json.hasImage }}',
            rightValue: true,
            operator: { type: 'boolean', operation: 'true' }
          }]
        }
      },
      position: [840, 300]
    })
  )
  .then(
    merge([
      // Success path: Parse Gemini response
      node({
        type: 'n8n-nodes-base.code',
        version: 2,
        config: {
          name: 'Format Success Response',
          parameters: {
            mode: 'runOnceForAllItems',
            language: 'javaScript',
            jsCode: `const item = $input.first();
const aiResponse = item.output || item.text || '';

// Try to extract JSON from the AI response
let analysis;
try {
  // Look for JSON in the response
  const jsonMatch = aiResponse.match(/\{[\\s\\S]*\\}/);
  if (jsonMatch) {
    analysis = JSON.parse(jsonMatch[0]);
  } else {
    // If no JSON found, create structured response from text
    analysis = {
      woundType: 'Analysis provided',
      severity: 'See full analysis',
      observations: aiResponse,
      careRecommendations: ['See full analysis below'],
      seekMedicalHelp: ['Consult a healthcare provider if symptoms worsen'],
      disclaimer: 'This is an AI analysis and not a substitute for professional medical advice.'
    };
  }
} catch (error) {
  analysis = {
    woundType: 'Unable to parse',
    severity: 'Unknown',
    observations: aiResponse,
    careRecommendations: ['Please consult a healthcare provider'],
    seekMedicalHelp: ['Any concerning symptoms'],
    disclaimer: 'This is an AI analysis and not a substitute for professional medical advice.'
  };
}

return [{
  json: {
    success: true,
    analysis: analysis,
    timestamp: new Date().toISOString()
  }
}];`
          },
          position: [1440, 200]
        }
      }),
      // Error path: Already formatted
      node({
        type: 'n8n-nodes-base.code',
        version: 2,
        config: {
          name: 'Pass Through Error',
          parameters: {
            mode: 'runOnceForAllItems',
            language: 'javaScript',
            jsCode: `const item = $input.first();
return [{
  json: {
    ...item,
    timestamp: new Date().toISOString()
  }
}];`
          },
          position: [1440, 400]
        }
      })
    ], {
      mode: 'append',
      name: 'Merge Results'
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.respondToWebhook',
      version: 1.5,
      config: {
        name: 'Return JSON Response',
        parameters: {
          respondWith: 'json',
          responseDataSource: 'set',
          responseBody: '={{ $json }}',
          options: {
            responseHeaders: {
              entries: [
                {
                  name: 'Content-Type',
                  value: 'application/json'
                },
                {
                  name: 'Access-Control-Allow-Origin',
                  value: '*'
                }
              ]
            },
            responseCode: '={{ $json.success ? 200 : 400 }}'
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
    saveManualExecutions: true
  });