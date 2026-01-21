return workflow('youtube-shorts-automation', 'Daily YouTube Shorts - AI Story Videos')
  // Morning Schedule (9 AM) - 3 videos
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
        name: 'Morning Topics',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              { id: '1', name: 'timeSlot', value: 'morning', type: 'string' },
              { id: '2', name: 'topics', value: [
                'A mysterious stranger arrives in a small town',
                'An unexpected discovery in an old attic',
                'A chance encounter that changes everything'
              ], type: 'array' }
            ]
          }
        },
        position: [540, 200]
      }
    }))
  )
  // Afternoon Schedule (2 PM) - 3 videos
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
        position: [240, 400]
      }
    })
    .then(node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Afternoon Topics',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              { id: '1', name: 'timeSlot', value: 'afternoon', type: 'string' },
              { id: '2', name: 'topics', value: [
                'The last message from a forgotten friend',
                'A secret hidden in plain sight',
                'When time stood still for just a moment'
              ], type: 'array' }
            ]
          }
        },
        position: [540, 400]
      }
    }))
  )
  // Night Schedule (9 PM) - 3 videos
  .add(
    trigger({
      type: 'n8n-nodes-base.scheduleTrigger',
      version: 1.3,
      config: {
        name: 'Night Schedule (9 PM)',
        parameters: {
          rule: {
            interval: [{
              field: 'days',
              daysInterval: 1,
              triggerAtHour: 21,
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
        name: 'Night Topics',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              { id: '1', name: 'timeSlot', value: 'night', type: 'string' },
              { id: '2', name: 'topics', value: [
                'The shadow that followed me home',
                'A dream that became reality',
                'The choice that haunted forever'
              ], type: 'array' }
            ]
          }
        },
        position: [540, 600]
      }
    }))
  )
  // Merge all three schedules
  .then(merge([
    node({ type: 'n8n-nodes-base.noOp', version: 1, config: { name: 'Morning Path', position: [840, 200] } }),
    node({ type: 'n8n-nodes-base.noOp', version: 1, config: { name: 'Afternoon Path', position: [840, 400] } }),
    node({ type: 'n8n-nodes-base.noOp', version: 1, config: { name: 'Night Path', position: [840, 600] } })
  ], {
    mode: 'append',
    name: 'Merge Schedules',
    parameters: {
      mode: 'append',
      numberInputs: 3
    },
    position: [1140, 400]
  }))
  // Split topics into individual items (3 per schedule)
  .then(node({
    type: 'n8n-nodes-base.code',
    version: 2,
    config: {
      name: 'Split Topics into Items',
      parameters: {
        mode: 'runOnceForAllItems',
        jsCode: `const items = [];
for (const item of $input.all()) {
  const timeSlot = item.timeSlot;
  const topics = item.topics;
  
  topics.forEach((topic, index) => {
    items.push({
      json: {
        timeSlot: timeSlot,
        topic: topic,
        videoNumber: index + 1
      }
    });
  });
}
return items;`
      },
      position: [1440, 400]
    }
  }))
  // AI Agent to create story script
  .then(node({
    type: '@n8n/n8n-nodes-langchain.agent',
    version: 3.1,
    config: {
      name: 'Story Creator Agent',
      parameters: {
        text: '={{ $json.topic }}',
        options: {
          systemMessage: `You are a creative storyteller specializing in short-form video content for YouTube Shorts.

Your task:
1. Take the given story topic and create a compelling 30-45 second narrative
2. Write a vivid, visual description that can be used to generate video content
3. Focus on strong imagery, emotion, and a clear beginning-middle-end structure
4. Keep the language cinematic and descriptive
5. Make it engaging for a young adult audience

Format your response as a single paragraph visual description suitable for video generation, without any additional commentary or metadata.`
        }
      },
      subnodes: {
        model: node({
          type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
          version: 1.3,
          config: {
            name: 'GPT-4 Model',
            parameters: {
              model: 'gpt-4',
              options: {
                temperature: 0.8,
                maxTokens: 300
              }
            },
            credentials: {
              openAiApi: newCredential('OpenAI API')
            }
          }
        })
      },
      position: [1740, 400]
    }
  }))
  // Extract story script from agent output
  .then(node({
    type: 'n8n-nodes-base.set',
    version: 3.4,
    config: {
      name: 'Prepare Video Generation',
      parameters: {
        mode: 'manual',
        assignments: {
          assignments: [
            { id: '1', name: 'storyScript', value: '={{ $json.output }}', type: 'string' },
            { id: '2', name: 'topic', value: '={{ $json.topic }}', type: 'string' },
            { id: '3', name: 'timeSlot', value: '={{ $json.timeSlot }}', type: 'string' },
            { id: '4', name: 'videoNumber', value: '={{ $json.videoNumber }}', type: 'number' }
          ]
        }
      },
      position: [2040, 400]
    }
  }))
  // Generate video using OpenAI Sora
  .then(node({
    type: '@n8n/n8n-nodes-langchain.openAi',
    version: 2.1,
    config: {
      name: 'Generate Video with Sora',
      parameters: {
        resource: 'video',
        operation: 'generate',
        modelId: {
          __rl: true,
          mode: 'list',
          value: 'sora-2-pro'
        },
        prompt: '={{ $json.storyScript }}',
        seconds: 10,
        size: '720x1280',
        options: {}
      },
      credentials: {
        openAiApi: newCredential('OpenAI API')
      },
      position: [2340, 400]
    }
  }))
  // Wait for video generation to complete
  .then(node({
    type: 'n8n-nodes-base.code',
    version: 2,
    config: {
      name: 'Process Video Response',
      parameters: {
        mode: 'runOnceForEachItem',
        jsCode: `// Extract video URL or file data from Sora response
const videoData = $input.item;

// Sora returns video data - extract the URL or binary data
let videoUrl = '';
if (videoData.url) {
  videoUrl = videoData.url;
} else if (videoData.data && videoData.data.url) {
  videoUrl = videoData.data.url;
}

return {
  json: {
    videoUrl: videoUrl,
    topic: videoData.topic,
    storyScript: videoData.storyScript,
    timeSlot: videoData.timeSlot,
    videoNumber: videoData.videoNumber,
    title: \`Short Story: \${videoData.topic.substring(0, 50)}\`,
    description: \`\${videoData.storyScript}\n\n#Shorts #Story #AIGenerated\`
  }
};`
      },
      position: [2640, 400]
    }
  }))
  // Download video from URL to binary data
  .then(node({
    type: 'n8n-nodes-base.httpRequest',
    version: 4.3,
    config: {
      name: 'Download Video File',
      parameters: {
        authentication: 'none',
        method: 'GET',
        url: '={{ $json.videoUrl }}',
        options: {
          response: {
            response: {
              responseFormat: 'file',
              outputPropertyName: 'videoData'
            }
          }
        }
      },
      position: [2940, 400]
    }
  }))
  // Upload to YouTube
  .then(node({
    type: 'n8n-nodes-base.youTube',
    version: 1,
    config: {
      name: 'Upload to YouTube',
      parameters: {
        resource: 'video',
        operation: 'upload',
        title: '={{ $json.title }}',
        regionCode: 'US',
        categoryId: '24',
        binaryProperty: 'videoData',
        options: {
          description: '={{ $json.description }}',
          privacyStatus: 'public',
          tags: ['shorts', 'story', 'ai', 'short story', 'creative'],
          madeForKids: false
        }
      },
      credentials: {
        youTubeOAuth2Api: newCredential('YouTube OAuth2')
      },
      position: [3240, 400]
    }
  }))
  // Log success
  .then(node({
    type: 'n8n-nodes-base.set',
    version: 3.4,
    config: {
      name: 'Log Upload Success',
      parameters: {
        mode: 'manual',
        assignments: {
          assignments: [
            { id: '1', name: 'status', value: 'success', type: 'string' },
            { id: '2', name: 'videoId', value: '={{ $json.id }}', type: 'string' },
            { id: '3', name: 'uploadedAt', value: '={{ $now }}', type: 'string' },
            { id: '4', name: 'topic', value: '={{ $json.topic }}', type: 'string' },
            { id: '5', name: 'timeSlot', value: '={{ $json.timeSlot }}', type: 'string' }
          ]
        }
      },
      position: [3540, 400]
    }
  }))
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    executionTimeout: 3600
  });