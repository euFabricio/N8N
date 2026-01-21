return workflow('youtube-shorts-automation', 'YouTube Shorts Daily Automation')
  // Morning batch: 3 videos at 9 AM
  .add(
    trigger({
      type: 'n8n-nodes-base.scheduleTrigger',
      version: 1.3,
      config: {
        name: 'Morning Schedule (9 AM)',
        parameters: {
          rule: {
            interval: [{
              field: 'days',
              daysInterval: 1,
              triggerAtHour: 9,
              triggerAtMinute: 0
            }]
          }
        },
        position: [240, 200]
      }
    })
    .then(node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Set Morning Batch',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              { id: '1', name: 'batchName', value: 'morning', type: 'string' },
              { id: '2', name: 'videoCount', value: 3, type: 'number' },
              { id: '3', name: 'batchTime', value: '9am', type: 'string' }
            ]
          }
        },
        position: [540, 200]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Create Video Items',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Create 3 items for 3 videos
const items = [];
for (let i = 1; i <= 3; i++) {
  items.push({
    json: {
      videoNumber: i,
      batchName: $input.first().json.batchName,
      batchTime: $input.first().json.batchTime
    }
  });
}
return items;`
        },
        position: [840, 200]
      }
    }))
    .then(node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'Generate Story Script',
        parameters: {
          text: 'Create a compelling 60-second short story script for YouTube Shorts. The story should be engaging, have a clear beginning, middle, and end. Include visual descriptions for each scene. Make it unique and creative. Story number: {{ $json.videoNumber }}',
          options: {
            systemMessage: 'You are a creative storyteller specializing in short-form video content. Create engaging, visual stories perfect for YouTube Shorts format (under 60 seconds).'
          }
        },
        subnodes: {
          model: node({
            type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
            version: 1.3,
            config: {
              name: 'OpenAI GPT-4',
              parameters: {
                model: 'gpt-4',
                options: {
                  temperature: 0.9
                }
              },
              credentials: {
                openAiApi: newCredential('OpenAI API')
              }
            }
          })
        },
        position: [1140, 200]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Format Story Data',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              { id: '1', name: 'storyScript', value: '={{ $json.output }}', type: 'string' },
              { id: '2', name: 'videoTitle', value: '={{ "Short Story #" + $json.videoNumber + " - " + $json.batchTime }}', type: 'string' },
              { id: '3', name: 'videoNumber', value: '={{ $json.videoNumber }}', type: 'number' }
            ]
          }
        },
        position: [1440, 200]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.httpRequest',
      version: 4.3,
      config: {
        name: 'Generate Video with Sora API',
        parameters: {
          authentication: 'none',
          method: 'POST',
          url: placeholder('Your Sora API endpoint URL'),
          sendBody: true,
          contentType: 'json',
          specifyBody: 'json',
          jsonBody: {
            prompt: '={{ $json.storyScript }}',
            duration: 60,
            format: 'vertical',
            resolution: '1080x1920'
          },
          options: {
            timeout: 300000
          }
        },
        position: [1740, 200]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.httpRequest',
      version: 4.3,
      config: {
        name: 'Download Video File',
        parameters: {
          authentication: 'none',
          method: 'GET',
          url: '={{ $json.video_url }}',
          options: {
            response: {
              response: {
                responseFormat: 'file'
              }
            }
          }
        },
        position: [2040, 200]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.youTube',
      version: 1,
      config: {
        name: 'Upload to YouTube',
        parameters: {
          resource: 'video',
          operation: 'upload',
          title: '={{ $json.videoTitle }}',
          regionCode: 'US',
          categoryId: '24',
          binaryProperty: 'data',
          options: {
            description: '={{ $json.storyScript }}',
            privacyStatus: 'public',
            tags: ['shorts', 'story', 'ai', 'short story']
          }
        },
        credentials: {
          youTubeOAuth2Api: newCredential('YouTube OAuth2')
        },
        position: [2340, 200]
      }
    }))
  )
  // Afternoon batch: 3 videos at 2 PM
  .add(
    trigger({
      type: 'n8n-nodes-base.scheduleTrigger',
      version: 1.3,
      config: {
        name: 'Afternoon Schedule (2 PM)',
        parameters: {
          rule: {
            interval: [{
              field: 'days',
              daysInterval: 1,
              triggerAtHour: 14,
              triggerAtMinute: 0
            }]
          }
        },
        position: [240, 600]
      }
    })
    .then(node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Set Afternoon Batch',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              { id: '1', name: 'batchName', value: 'afternoon', type: 'string' },
              { id: '2', name: 'videoCount', value: 3, type: 'number' },
              { id: '3', name: 'batchTime', value: '2pm', type: 'string' }
            ]
          }
        },
        position: [540, 600]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Create Video Items 2',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Create 3 items for 3 videos
const items = [];
for (let i = 4; i <= 6; i++) {
  items.push({
    json: {
      videoNumber: i,
      batchName: $input.first().json.batchName,
      batchTime: $input.first().json.batchTime
    }
  });
}
return items;`
        },
        position: [840, 600]
      }
    }))
    .then(node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'Generate Story Script 2',
        parameters: {
          text: 'Create a compelling 60-second short story script for YouTube Shorts. The story should be engaging, have a clear beginning, middle, and end. Include visual descriptions for each scene. Make it unique and creative. Story number: {{ $json.videoNumber }}',
          options: {
            systemMessage: 'You are a creative storyteller specializing in short-form video content. Create engaging, visual stories perfect for YouTube Shorts format (under 60 seconds).'
          }
        },
        subnodes: {
          model: node({
            type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
            version: 1.3,
            config: {
              name: 'OpenAI GPT-4 2',
              parameters: {
                model: 'gpt-4',
                options: {
                  temperature: 0.9
                }
              },
              credentials: {
                openAiApi: newCredential('OpenAI API')
              }
            }
          })
        },
        position: [1140, 600]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Format Story Data 2',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              { id: '1', name: 'storyScript', value: '={{ $json.output }}', type: 'string' },
              { id: '2', name: 'videoTitle', value: '={{ "Short Story #" + $json.videoNumber + " - " + $json.batchTime }}', type: 'string' },
              { id: '3', name: 'videoNumber', value: '={{ $json.videoNumber }}', type: 'number' }
            ]
          }
        },
        position: [1440, 600]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.httpRequest',
      version: 4.3,
      config: {
        name: 'Generate Video with Sora API 2',
        parameters: {
          authentication: 'none',
          method: 'POST',
          url: placeholder('Your Sora API endpoint URL'),
          sendBody: true,
          contentType: 'json',
          specifyBody: 'json',
          jsonBody: {
            prompt: '={{ $json.storyScript }}',
            duration: 60,
            format: 'vertical',
            resolution: '1080x1920'
          },
          options: {
            timeout: 300000
          }
        },
        position: [1740, 600]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.httpRequest',
      version: 4.3,
      config: {
        name: 'Download Video File 2',
        parameters: {
          authentication: 'none',
          method: 'GET',
          url: '={{ $json.video_url }}',
          options: {
            response: {
              response: {
                responseFormat: 'file'
              }
            }
          }
        },
        position: [2040, 600]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.youTube',
      version: 1,
      config: {
        name: 'Upload to YouTube 2',
        parameters: {
          resource: 'video',
          operation: 'upload',
          title: '={{ $json.videoTitle }}',
          regionCode: 'US',
          categoryId: '24',
          binaryProperty: 'data',
          options: {
            description: '={{ $json.storyScript }}',
            privacyStatus: 'public',
            tags: ['shorts', 'story', 'ai', 'short story']
          }
        },
        credentials: {
          youTubeOAuth2Api: newCredential('YouTube OAuth2')
        },
        position: [2340, 600]
      }
    }))
  )
  // Night batch: 3 videos at 8 PM
  .add(
    trigger({
      type: 'n8n-nodes-base.scheduleTrigger',
      version: 1.3,
      config: {
        name: 'Night Schedule (8 PM)',
        parameters: {
          rule: {
            interval: [{
              field: 'days',
              daysInterval: 1,
              triggerAtHour: 20,
              triggerAtMinute: 0
            }]
          }
        },
        position: [240, 1000]
      }
    })
    .then(node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Set Night Batch',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              { id: '1', name: 'batchName', value: 'night', type: 'string' },
              { id: '2', name: 'videoCount', value: 3, type: 'number' },
              { id: '3', name: 'batchTime', value: '8pm', type: 'string' }
            ]
          }
        },
        position: [540, 1000]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Create Video Items 3',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Create 3 items for 3 videos
const items = [];
for (let i = 7; i <= 9; i++) {
  items.push({
    json: {
      videoNumber: i,
      batchName: $input.first().json.batchName,
      batchTime: $input.first().json.batchTime
    }
  });
}
return items;`
        },
        position: [840, 1000]
      }
    }))
    .then(node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'Generate Story Script 3',
        parameters: {
          text: 'Create a compelling 60-second short story script for YouTube Shorts. The story should be engaging, have a clear beginning, middle, and end. Include visual descriptions for each scene. Make it unique and creative. Story number: {{ $json.videoNumber }}',
          options: {
            systemMessage: 'You are a creative storyteller specializing in short-form video content. Create engaging, visual stories perfect for YouTube Shorts format (under 60 seconds).'
          }
        },
        subnodes: {
          model: node({
            type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
            version: 1.3,
            config: {
              name: 'OpenAI GPT-4 3',
              parameters: {
                model: 'gpt-4',
                options: {
                  temperature: 0.9
                }
              },
              credentials: {
                openAiApi: newCredential('OpenAI API')
              }
            }
          })
        },
        position: [1140, 1000]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Format Story Data 3',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              { id: '1', name: 'storyScript', value: '={{ $json.output }}', type: 'string' },
              { id: '2', name: 'videoTitle', value: '={{ "Short Story #" + $json.videoNumber + " - " + $json.batchTime }}', type: 'string' },
              { id: '3', name: 'videoNumber', value: '={{ $json.videoNumber }}', type: 'number' }
            ]
          }
        },
        position: [1440, 1000]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.httpRequest',
      version: 4.3,
      config: {
        name: 'Generate Video with Sora API 3',
        parameters: {
          authentication: 'none',
          method: 'POST',
          url: placeholder('Your Sora API endpoint URL'),
          sendBody: true,
          contentType: 'json',
          specifyBody: 'json',
          jsonBody: {
            prompt: '={{ $json.storyScript }}',
            duration: 60,
            format: 'vertical',
            resolution: '1080x1920'
          },
          options: {
            timeout: 300000
          }
        },
        position: [1740, 1000]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.httpRequest',
      version: 4.3,
      config: {
        name: 'Download Video File 3',
        parameters: {
          authentication: 'none',
          method: 'GET',
          url: '={{ $json.video_url }}',
          options: {
            response: {
              response: {
                responseFormat: 'file'
              }
            }
          }
        },
        position: [2040, 1000]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.youTube',
      version: 1,
      config: {
        name: 'Upload to YouTube 3',
        parameters: {
          resource: 'video',
          operation: 'upload',
          title: '={{ $json.videoTitle }}',
          regionCode: 'US',
          categoryId: '24',
          binaryProperty: 'data',
          options: {
            description: '={{ $json.storyScript }}',
            privacyStatus: 'public',
            tags: ['shorts', 'story', 'ai', 'short story']
          }
        },
        credentials: {
          youTubeOAuth2Api: newCredential('YouTube OAuth2')
        },
        position: [2340, 1000]
      }
    }))
  );