return workflow('youtube-shorts-automation', 'YouTube Shorts Story Generator')
  // ========== MORNING SCHEDULE (9 AM) - 3 Videos ==========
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
        name: 'Morning Story Topics',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              { id: '1', name: 'topic1', value: 'A mysterious stranger arrives in a small town', type: 'string' },
              { id: '2', name: 'topic2', value: 'A child discovers a magical object in their backyard', type: 'string' },
              { id: '3', name: 'topic3', value: 'Two old friends reunite after 20 years apart', type: 'string' },
              { id: '4', name: 'timeSlot', value: 'morning', type: 'string' },
              { id: '5', name: 'batchNumber', value: 1, type: 'number' }
            ]
          },
          duplicateItem: true,
          duplicateCount: 2
        },
        position: [540, 200]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Extract Topic',
        parameters: {
          mode: 'runOnceForEachItem',
          jsCode: `const topics = [
  $input.item.json.topic1,
  $input.item.json.topic2,
  $input.item.json.topic3
];

const index = $itemIndex % 3;
return {
  json: {
    topic: topics[index],
    timeSlot: $input.item.json.timeSlot,
    videoNumber: index + 1
  }
};`
        },
        position: [840, 200]
      }
    }))
    .then(node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'Story Creation Agent',
        parameters: {
          text: `You are a creative short story writer for YouTube Shorts. Create an engaging 30-45 second story based on this topic: {{ $json.topic }}\n\nYour story should:\n- Be captivating and concise\n- Have a clear beginning, middle, and end\n- Be suitable for a visual short video\n- Include vivid imagery and emotion\n- Be appropriate for all audiences\n\nProvide ONLY the story text, no additional commentary.`,
          hasOutputParser: false,
          options: {}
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
        position: [1140, 200]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Prepare Video Prompt',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              { id: '1', name: 'storyText', value: '={{ $json.output }}', type: 'string' },
              { id: '2', name: 'videoPrompt', value: '={{ "Create a cinematic short video that visually tells this story: " + $json.output + ". Use dramatic lighting, smooth camera movements, and emotional visuals." }}', type: 'string' },
              { id: '3', name: 'videoTitle', value: '={{ $(\'Extract Topic\').item.json.topic }}', type: 'string' },
              { id: '4', name: 'timeSlot', value: '={{ $(\'Extract Topic\').item.json.timeSlot }}', type: 'string' },
              { id: '5', name: 'videoNumber', value: '={{ $(\'Extract Topic\').item.json.videoNumber }}', type: 'number' }
            ]
          }
        },
        position: [1440, 200]
      }
    }))
    .then(node({
      type: '@n8n/n8n-nodes-langchain.openAi',
      version: 2.1,
      config: {
        name: 'Generate Video with Sora',
        parameters: {
          resource: 'video',
          operation: 'generate',
          modelId: { __rl: true, mode: 'list', value: 'sora-2-pro' },
          prompt: '={{ $json.videoPrompt }}',
          seconds: 30,
          size: '720x1280',
          options: {}
        },
        credentials: {
          openAiApi: newCredential('OpenAI API')
        },
        position: [1740, 200]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.wait',
      version: 1.1,
      config: {
        name: 'Wait for Video Processing',
        parameters: {
          resume: 'timeInterval',
          amount: 60,
          unit: 'seconds'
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
          title: '={{ $(\'Prepare Video Prompt\').item.json.videoTitle + " - Short Story #" + $(\'Prepare Video Prompt\').item.json.videoNumber }}',
          regionCode: 'US',
          categoryId: '24',
          binaryProperty: 'data',
          options: {
            description: '={{ $(\'Prepare Video Prompt\').item.json.storyText }}',
            privacyStatus: 'public',
            tags: ['shorts', 'story', 'short story', 'ai generated', 'creative writing']
          }
        },
        credentials: {
          youTubeOAuth2Api: newCredential('YouTube OAuth2')
        },
        position: [2340, 200]
      }
    }))
  )

  // ========== AFTERNOON SCHEDULE (2 PM) - 3 Videos ==========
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
        name: 'Afternoon Story Topics',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              { id: '1', name: 'topic1', value: 'A robot learns what it means to be human', type: 'string' },
              { id: '2', name: 'topic2', value: 'A time traveler makes one small change that alters everything', type: 'string' },
              { id: '3', name: 'topic3', value: 'A painter discovers their art comes to life at midnight', type: 'string' },
              { id: '4', name: 'timeSlot', value: 'afternoon', type: 'string' },
              { id: '5', name: 'batchNumber', value: 2, type: 'number' }
            ]
          },
          duplicateItem: true,
          duplicateCount: 2
        },
        position: [540, 600]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Extract Topic Afternoon',
        parameters: {
          mode: 'runOnceForEachItem',
          jsCode: `const topics = [
  $input.item.json.topic1,
  $input.item.json.topic2,
  $input.item.json.topic3
];

const index = $itemIndex % 3;
return {
  json: {
    topic: topics[index],
    timeSlot: $input.item.json.timeSlot,
    videoNumber: index + 1
  }
};`
        },
        position: [840, 600]
      }
    }))
    .then(node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'Story Creation Agent Afternoon',
        parameters: {
          text: `You are a creative short story writer for YouTube Shorts. Create an engaging 30-45 second story based on this topic: {{ $json.topic }}\n\nYour story should:\n- Be captivating and concise\n- Have a clear beginning, middle, and end\n- Be suitable for a visual short video\n- Include vivid imagery and emotion\n- Be appropriate for all audiences\n\nProvide ONLY the story text, no additional commentary.`,
          hasOutputParser: false,
          options: {}
        },
        subnodes: {
          model: node({
            type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
            version: 1.3,
            config: {
              name: 'GPT-4 Model Afternoon',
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
        position: [1140, 600]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Prepare Video Prompt Afternoon',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              { id: '1', name: 'storyText', value: '={{ $json.output }}', type: 'string' },
              { id: '2', name: 'videoPrompt', value: '={{ "Create a cinematic short video that visually tells this story: " + $json.output + ". Use dramatic lighting, smooth camera movements, and emotional visuals." }}', type: 'string' },
              { id: '3', name: 'videoTitle', value: '={{ $(\'Extract Topic Afternoon\').item.json.topic }}', type: 'string' },
              { id: '4', name: 'timeSlot', value: '={{ $(\'Extract Topic Afternoon\').item.json.timeSlot }}', type: 'string' },
              { id: '5', name: 'videoNumber', value: '={{ $(\'Extract Topic Afternoon\').item.json.videoNumber }}', type: 'number' }
            ]
          }
        },
        position: [1440, 600]
      }
    }))
    .then(node({
      type: '@n8n/n8n-nodes-langchain.openAi',
      version: 2.1,
      config: {
        name: 'Generate Video with Sora Afternoon',
        parameters: {
          resource: 'video',
          operation: 'generate',
          modelId: { __rl: true, mode: 'list', value: 'sora-2-pro' },
          prompt: '={{ $json.videoPrompt }}',
          seconds: 30,
          size: '720x1280',
          options: {}
        },
        credentials: {
          openAiApi: newCredential('OpenAI API')
        },
        position: [1740, 600]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.wait',
      version: 1.1,
      config: {
        name: 'Wait for Video Processing Afternoon',
        parameters: {
          resume: 'timeInterval',
          amount: 60,
          unit: 'seconds'
        },
        position: [2040, 600]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.youTube',
      version: 1,
      config: {
        name: 'Upload to YouTube Afternoon',
        parameters: {
          resource: 'video',
          operation: 'upload',
          title: '={{ $(\'Prepare Video Prompt Afternoon\').item.json.videoTitle + " - Short Story #" + $(\'Prepare Video Prompt Afternoon\').item.json.videoNumber }}',
          regionCode: 'US',
          categoryId: '24',
          binaryProperty: 'data',
          options: {
            description: '={{ $(\'Prepare Video Prompt Afternoon\').item.json.storyText }}',
            privacyStatus: 'public',
            tags: ['shorts', 'story', 'short story', 'ai generated', 'creative writing']
          }
        },
        credentials: {
          youTubeOAuth2Api: newCredential('YouTube OAuth2')
        },
        position: [2340, 600]
      }
    }))
  )

  // ========== NIGHT SCHEDULE (9 PM) - 3 Videos ==========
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
        position: [240, 1000]
      }
    })
    .then(node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Night Story Topics',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              { id: '1', name: 'topic1', value: 'A lighthouse keeper encounters something in the fog', type: 'string' },
              { id: '2', name: 'topic2', value: 'A musician hears a melody that no one else can hear', type: 'string' },
              { id: '3', name: 'topic3', value: 'A letter arrives 50 years too late', type: 'string' },
              { id: '4', name: 'timeSlot', value: 'night', type: 'string' },
              { id: '5', name: 'batchNumber', value: 3, type: 'number' }
            ]
          },
          duplicateItem: true,
          duplicateCount: 2
        },
        position: [540, 1000]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Extract Topic Night',
        parameters: {
          mode: 'runOnceForEachItem',
          jsCode: `const topics = [
  $input.item.json.topic1,
  $input.item.json.topic2,
  $input.item.json.topic3
];

const index = $itemIndex % 3;
return {
  json: {
    topic: topics[index],
    timeSlot: $input.item.json.timeSlot,
    videoNumber: index + 1
  }
};`
        },
        position: [840, 1000]
      }
    }))
    .then(node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'Story Creation Agent Night',
        parameters: {
          text: `You are a creative short story writer for YouTube Shorts. Create an engaging 30-45 second story based on this topic: {{ $json.topic }}\n\nYour story should:\n- Be captivating and concise\n- Have a clear beginning, middle, and end\n- Be suitable for a visual short video\n- Include vivid imagery and emotion\n- Be appropriate for all audiences\n\nProvide ONLY the story text, no additional commentary.`,
          hasOutputParser: false,
          options: {}
        },
        subnodes: {
          model: node({
            type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
            version: 1.3,
            config: {
              name: 'GPT-4 Model Night',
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
        position: [1140, 1000]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Prepare Video Prompt Night',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              { id: '1', name: 'storyText', value: '={{ $json.output }}', type: 'string' },
              { id: '2', name: 'videoPrompt', value: '={{ "Create a cinematic short video that visually tells this story: " + $json.output + ". Use dramatic lighting, smooth camera movements, and emotional visuals." }}', type: 'string' },
              { id: '3', name: 'videoTitle', value: '={{ $(\'Extract Topic Night\').item.json.topic }}', type: 'string' },
              { id: '4', name: 'timeSlot', value: '={{ $(\'Extract Topic Night\').item.json.timeSlot }}', type: 'string' },
              { id: '5', name: 'videoNumber', value: '={{ $(\'Extract Topic Night\').item.json.videoNumber }}', type: 'number' }
            ]
          }
        },
        position: [1440, 1000]
      }
    }))
    .then(node({
      type: '@n8n/n8n-nodes-langchain.openAi',
      version: 2.1,
      config: {
        name: 'Generate Video with Sora Night',
        parameters: {
          resource: 'video',
          operation: 'generate',
          modelId: { __rl: true, mode: 'list', value: 'sora-2-pro' },
          prompt: '={{ $json.videoPrompt }}',
          seconds: 30,
          size: '720x1280',
          options: {}
        },
        credentials: {
          openAiApi: newCredential('OpenAI API')
        },
        position: [1740, 1000]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.wait',
      version: 1.1,
      config: {
        name: 'Wait for Video Processing Night',
        parameters: {
          resume: 'timeInterval',
          amount: 60,
          unit: 'seconds'
        },
        position: [2040, 1000]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.youTube',
      version: 1,
      config: {
        name: 'Upload to YouTube Night',
        parameters: {
          resource: 'video',
          operation: 'upload',
          title: '={{ $(\'Prepare Video Prompt Night\').item.json.videoTitle + " - Short Story #" + $(\'Prepare Video Prompt Night\').item.json.videoNumber }}',
          regionCode: 'US',
          categoryId: '24',
          binaryProperty: 'data',
          options: {
            description: '={{ $(\'Prepare Video Prompt Night\').item.json.storyText }}',
            privacyStatus: 'public',
            tags: ['shorts', 'story', 'short story', 'ai generated', 'creative writing']
          }
        },
        credentials: {
          youTubeOAuth2Api: newCredential('YouTube OAuth2')
        },
        position: [2340, 1000]
      }
    }))
  )
  .settings({
    timezone: 'America/New_York'
  });