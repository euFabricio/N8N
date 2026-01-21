return workflow('youtube-shorts-automation', 'YouTube Shorts Daily Automation')
  // Morning trigger - 9 AM
  .add(
    trigger({
      type: 'n8n-nodes-base.scheduleTrigger',
      version: 1.3,
      config: {
        name: 'Morning Trigger (9 AM)',
        position: [240, 200],
        parameters: {
          rule: {
            interval: [{
              field: 'days',
              daysInterval: 1,
              triggerAtHour: 9,
              triggerAtMinute: 0
            }]
          }
        }
      }
    })
    .then(node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Set Batch Info (Morning)',
        position: [540, 200],
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              { id: '1', name: 'batchName', value: 'Morning', type: 'string' },
              { id: '2', name: 'batchNumber', value: 1, type: 'number' },
              { id: '3', name: 'videoCount', value: 3, type: 'number' }
            ]
          }
        }
      }
    }))
  )
  // Afternoon trigger - 2 PM
  .add(
    trigger({
      type: 'n8n-nodes-base.scheduleTrigger',
      version: 1.3,
      config: {
        name: 'Afternoon Trigger (2 PM)',
        position: [240, 500],
        parameters: {
          rule: {
            interval: [{
              field: 'days',
              daysInterval: 1,
              triggerAtHour: 14,
              triggerAtMinute: 0
            }]
          }
        }
      }
    })
    .then(node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Set Batch Info (Afternoon)',
        position: [540, 500],
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              { id: '1', name: 'batchName', value: 'Afternoon', type: 'string' },
              { id: '2', name: 'batchNumber', value: 2, type: 'number' },
              { id: '3', name: 'videoCount', value: 3, type: 'number' }
            ]
          }
        }
      }
    }))
  )
  // Night trigger - 8 PM
  .add(
    trigger({
      type: 'n8n-nodes-base.scheduleTrigger',
      version: 1.3,
      config: {
        name: 'Night Trigger (8 PM)',
        position: [240, 800],
        parameters: {
          rule: {
            interval: [{
              field: 'days',
              daysInterval: 1,
              triggerAtHour: 20,
              triggerAtMinute: 0
            }]
          }
        }
      }
    })
    .then(node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Set Batch Info (Night)',
        position: [540, 800],
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              { id: '1', name: 'batchName', value: 'Night', type: 'string' },
              { id: '2', name: 'batchNumber', value: 3, type: 'number' },
              { id: '3', name: 'videoCount', value: 3, type: 'number' }
            ]
          }
        }
      }
    }))
  )
  // Merge all three triggers
  .then(merge([
    node({ type: 'n8n-nodes-base.set', version: 3.4, config: { name: 'Morning Path', position: [840, 200] } }),
    node({ type: 'n8n-nodes-base.set', version: 3.4, config: { name: 'Afternoon Path', position: [840, 500] } }),
    node({ type: 'n8n-nodes-base.set', version: 3.4, config: { name: 'Night Path', position: [840, 800] } })
  ], {
    mode: 'append',
    name: 'Merge All Batches',
    position: [1140, 500]
  }))
  // Generate 3 story ideas using AI
  .then(node({
    type: 'n8n-nodes-base.code',
    version: 2,
    config: {
      name: 'Create 3 Story Slots',
      position: [1440, 500],
      parameters: {
        mode: 'runOnceForAllItems',
        jsCode: `// Create 3 items for 3 videos\nconst batchInfo = $input.first();\nconst items = [];\n\nfor (let i = 1; i <= 3; i++) {\n  items.push({\n    json: {\n      batchName: batchInfo.batchName,\n      batchNumber: batchInfo.batchNumber,\n      videoNumber: i,\n      storyIndex: i\n    }\n  });\n}\n\nreturn items;`
      }
    }
  }))
  // Generate story ideas with AI
  .then(node({
    type: '@n8n/n8n-nodes-langchain.agent',
    version: 3.1,
    config: {
      name: 'Generate Story Idea',
      position: [1740, 500],
      parameters: {
        text: 'Generate a unique, engaging short story idea suitable for a 60-second YouTube Short video. The story should be: 1) Visually compelling, 2) Have a clear beginning and end, 3) Be emotionally engaging, 4) Suitable for video format. Return ONLY the story concept in 2-3 sentences, no additional commentary.',
        options: {}
      },
      subnodes: {
        model: node({
          type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
          version: 1.3,
          config: {
            name: 'OpenAI GPT',
            credentials: {
              openAiApi: newCredential('OpenAI API')
            },
            parameters: {
              model: 'gpt-4o',
              options: {
                temperature: 0.9
              }
            }
          }
        })
      }
    }
  }))
  // Extract story from AI response
  .then(node({
    type: 'n8n-nodes-base.set',
    version: 3.4,
    config: {
      name: 'Extract Story',
      position: [2040, 500],
      parameters: {
        mode: 'manual',
        assignments: {
          assignments: [
            { id: '1', name: 'storyIdea', value: '={{ $json.output }}', type: 'string' },
            { id: '2', name: 'batchName', value: '={{ $json.batchName }}', type: 'string' },
            { id: '3', name: 'videoNumber', value: '={{ $json.videoNumber }}', type: 'number' }
          ]
        }
      }
    }
  }))
  // Generate video prompt from story
  .then(node({
    type: 'n8n-nodes-base.code',
    version: 2,
    config: {
      name: 'Create Video Prompt',
      position: [2340, 500],
      parameters: {
        mode: 'runOnceForEachItem',
        jsCode: `// Create a detailed video prompt for Sora\nconst story = $input.item.json.storyIdea;\nconst videoPrompt = \`Create a cinematic 60-second video for this story: \${story}. The video should be visually stunning, emotionally engaging, with smooth camera movements and professional cinematography. Optimized for vertical format (9:16 aspect ratio) for YouTube Shorts.\`;\n\nreturn {\n  json: {\n    ...\$input.item.json,\n    videoPrompt: videoPrompt\n  }\n};`
      }
    }
  }))
  // Generate video with OpenAI Sora
  .then(node({
    type: '@n8n/n8n-nodes-langchain.openAi',
    version: 2.1,
    config: {
      name: 'Generate Video (Sora)',
      position: [2640, 500],
      credentials: {
        openAiApi: newCredential('OpenAI API')
      },
      parameters: {
        resource: 'video',
        operation: 'generate',
        modelId: { __rl: true, mode: 'list', value: 'sora-2-pro' },
        prompt: '={{ $json.videoPrompt }}',
        seconds: 60,
        size: '720x1280',
        options: {}
      }
    }
  }))
  // Download video from URL
  .then(node({
    type: 'n8n-nodes-base.httpRequest',
    version: 4.3,
    config: {
      name: 'Download Video',
      position: [2940, 500],
      parameters: {
        authentication: 'none',
        method: 'GET',
        url: '={{ $json.data[0].url }}',
        options: {
          response: {
            response: {
              responseFormat: 'file'
            }
          }
        }
      }
    }
  }))
  // Prepare video metadata
  .then(node({
    type: 'n8n-nodes-base.set',
    version: 3.4,
    config: {
      name: 'Prepare Video Metadata',
      position: [3240, 500],
      parameters: {
        mode: 'manual',
        assignments: {
          assignments: [
            { id: '1', name: 'title', value: '={{ "Short Story #" + $json.videoNumber + " - " + $json.batchName }}', type: 'string' },
            { id: '2', name: 'description', value: '={{ $json.storyIdea + "\\n\\n#Shorts #ShortStory #AIGenerated" }}', type: 'string' },
            { id: '3', name: 'videoData', value: '={{ $binary.data }}', type: 'object' }
          ]
        }
      }
    }
  }))
  // Upload to YouTube
  .then(node({
    type: 'n8n-nodes-base.youTube',
    version: 1,
    config: {
      name: 'Upload to YouTube',
      position: [3540, 500],
      credentials: {
        youTubeOAuth2Api: newCredential('YouTube OAuth2')
      },
      parameters: {
        resource: 'video',
        operation: 'upload',
        title: '={{ $json.title }}',
        categoryId: '24',
        regionCode: 'US',
        binaryProperty: 'data',
        options: {
          description: '={{ $json.description }}',
          privacyStatus: 'public',
          tags: ['shorts', 'short story', 'ai generated', 'storytelling']
        }
      }
    }
  }))
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all'
  });