return workflow('eval-1768905459527-2etrv5cfm', 'Wound Image Analysis with Gemini AI')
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
        name: 'Validate Image Upload',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Check if image data exists in the request
const items = $input.all();

if (!items || items.length === 0) {
  return [{
    json: {
      error: true,
      message: 'No data received in webhook request'
    }
  }];
}

const data = items[0].json;
const binary = items[0].binary;

// Check for image in binary data
if (binary && binary.data) {
  return [{
    json: {
      error: false,
      hasImage: true,
      imageSource: 'binary'
    },
    binary: binary
  }];
}

// Check for base64 image in JSON body
if (data.image || data.file || data.woundImage) {
  const imageData = data.image || data.file || data.woundImage;
  
  // Validate it looks like base64 or URL
  if (typeof imageData === 'string' && imageData.length > 0) {
    return [{
      json: {
        error: false,
        hasImage: true,
        imageSource: 'base64',
        imageData: imageData,
        additionalInfo: data.notes || data.patientInfo || ''
      }
    }];
  }
}

// No valid image found
return [{
  json: {
    error: true,
    message: 'No valid image found. Please upload an image in the request body or as binary data.'
  }
}];`
        },
        position: [540, 300]
      }
    })
  )
  .then(
    ifBranch([
      // True branch: Valid image - proceed with analysis
      node({
        type: '@n8n/n8n-nodes-langchain.agent',
        version: 3.1,
        config: {
          name: 'Analyze Wound with Gemini',
          parameters: {
            text: `You are a medical wound analysis assistant. Analyze the provided wound image carefully and provide:

1. **Wound Type Identification**: Identify the type of wound (e.g., laceration, abrasion, burn, pressure ulcer, surgical wound, diabetic ulcer, etc.)

2. **Wound Characteristics**: Describe:
   - Size and depth (if visible)
   - Color and appearance
   - Signs of infection (redness, swelling, discharge)
   - Healing stage (acute, healing, chronic)

3. **Wound Care Recommendations**: Provide specific, actionable care instructions:
   - Cleaning procedures
   - Appropriate dressing type
   - Frequency of dressing changes
   - When to seek professional medical attention
   - Any red flags to watch for

4. **Important Disclaimer**: Always include that this is AI-assisted analysis and should not replace professional medical evaluation.

Format your response as a structured JSON object with these exact fields:
{
  "woundType": "type of wound",
  "characteristics": {
    "size": "description",
    "appearance": "description",
    "infectionSigns": "description",
    "healingStage": "description"
  },
  "recommendations": {
    "cleaning": "instructions",
    "dressing": "type and application",
    "changeFrequency": "how often",
    "seekCare": "when to see a doctor",
    "warnings": "red flags"
  },
  "disclaimer": "medical disclaimer text"
}

Additional context from user: {{ $json.additionalInfo || 'None provided' }}`,
            options: {
              systemMessage: 'You are a medical AI assistant specializing in wound assessment. Provide accurate, helpful analysis while emphasizing the importance of professional medical care for serious wounds.'
            }
          },
          subnodes: {
            model: node({
              type: '@n8n/n8n-nodes-langchain.lmChatGoogleGemini',
              version: 1,
              config: {
                name: 'Gemini Vision Model',
                parameters: {
                  modelName: 'models/gemini-2.0-flash-exp',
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
      // False branch: Invalid/missing image - return error
      node({
        type: 'n8n-nodes-base.code',
        version: 2,
        config: {
          name: 'Format Error Response',
          parameters: {
            mode: 'runOnceForAllItems',
            jsCode: `const data = $input.first().json;

return [{
  json: {
    success: false,
    error: data.message || 'Invalid request',
    timestamp: new Date().toISOString()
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
            leftValue: '={{ $json.error }}',
            rightValue: false,
            operator: { type: 'boolean', operation: 'equals' }
          }]
        }
      },
      position: [840, 300]
    })
  )
  .then(
    merge([
      // Branch 1: Success path - format AI response
      node({
        type: 'n8n-nodes-base.code',
        version: 2,
        config: {
          name: 'Format Success Response',
          parameters: {
            mode: 'runOnceForAllItems',
            jsCode: `const aiResponse = $input.first().json;

// Extract the AI's response text
let analysisText = aiResponse.output || aiResponse.text || JSON.stringify(aiResponse);

// Try to parse if it's JSON
let analysis;
try {
  // Remove markdown code blocks if present
  analysisText = analysisText.replace(/\`\`\`json\n?/g, '').replace(/\`\`\`\n?/g, '');
  analysis = JSON.parse(analysisText);
} catch (e) {
  // If not valid JSON, structure it manually
  analysis = {
    woundType: 'Analysis completed',
    rawAnalysis: analysisText,
    note: 'AI provided unstructured response'
  };
}

return [{
  json: {
    success: true,
    timestamp: new Date().toISOString(),
    analysis: analysis
  }
}];`
          },
          position: [1440, 200]
        }
      }),
      // Branch 2: Error path - already formatted
      node({
        type: 'n8n-nodes-base.code',
        version: 2,
        config: {
          name: 'Pass Through Error',
          parameters: {
            mode: 'runOnceForAllItems',
            jsCode: `// Error response is already formatted, just pass it through
return $input.all();`
          },
          position: [1440, 400]
        }
      })
    ], {
      mode: 'append',
      name: 'Merge Responses'
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.respondToWebhook',
      version: 1.5,
      config: {
        name: 'Return JSON Response',
        parameters: {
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
            responseCode: '={{ $json.success === false ? 400 : 200 }}'
          }
        },
        position: [1740, 300]
      }
    })
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all'
  });