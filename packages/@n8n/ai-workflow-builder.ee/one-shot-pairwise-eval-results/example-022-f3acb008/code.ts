return workflow('ebook-creator', 'Automated Ebook Creator')
  .add(
    trigger({
      type: 'n8n-nodes-base.manualTrigger',
      version: 1,
      config: {
        name: 'Start Ebook Creation',
        position: [240, 300]
      }
    })
  )
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'Ebook Generation Agent',
        parameters: {
          text: `You are an expert ebook creator. Your task is to autonomously create a complete, professional ebook on a profitable beginner-friendly topic.

Your ebook MUST include:
1. A catchy, marketable title
2. An engaging introduction (2-3 paragraphs)
3. Exactly 5 short chapters with actionable, beginner-friendly content (each chapter should be 3-4 paragraphs)
4. A compelling conclusion (2-3 paragraphs)

Choose ONE profitable topic from these niches:
- Personal finance for beginners
- Productivity hacks for busy professionals
- Healthy meal prep for beginners
- Starting a side hustle
- Digital marketing basics
- Time management strategies
- Mindfulness and stress reduction
- Home organization tips

IMPORTANT: Return your response in the exact JSON structure specified by the output parser. Each chapter must be a separate object in the chapters array with 'title' and 'content' fields.`,
          hasOutputParser: true
        },
        subnodes: {
          model: languageModel({
            type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
            version: 1.3,
            config: {
              name: 'OpenAI GPT-4',
              parameters: {
                model: 'gpt-4o-mini',
                options: {
                  temperature: 0.8,
                  maxTokens: 4000
                }
              },
              credentials: {
                openAiApi: newCredential('OpenAI API')
              }
            }
          }),
          outputParser: outputParser({
            type: '@n8n/n8n-nodes-langchain.outputParserStructured',
            version: 1.3,
            config: {
              name: 'Ebook Structure Parser',
              parameters: {
                jsonSchemaExample: {
                  title: 'The Ultimate Guide to Personal Finance for Beginners',
                  introduction: 'Welcome to your journey towards financial freedom. This ebook will guide you through the essential steps...',
                  chapters: [
                    {
                      title: 'Chapter 1: Understanding Your Money Mindset',
                      content: 'Your relationship with money starts in your mind. Many people struggle with finances not because they lack knowledge, but because they have limiting beliefs...'
                    },
                    {
                      title: 'Chapter 2: Creating Your First Budget',
                      content: 'Budgeting is the foundation of financial success. In this chapter, you will learn how to track your income and expenses...'
                    },
                    {
                      title: 'Chapter 3: Building an Emergency Fund',
                      content: 'Life is unpredictable, and having an emergency fund is your financial safety net. This chapter will show you how to start saving...'
                    },
                    {
                      title: 'Chapter 4: Eliminating Debt Strategically',
                      content: 'Debt can feel overwhelming, but with the right strategy, you can become debt-free. Learn about the snowball and avalanche methods...'
                    },
                    {
                      title: 'Chapter 5: Starting Your Investment Journey',
                      content: 'Investing might seem intimidating, but it is essential for building long-term wealth. This chapter introduces beginner-friendly investment options...'
                    }
                  ],
                  conclusion: 'Congratulations on completing this ebook! You now have the foundational knowledge to take control of your financial future. Remember, the journey to financial freedom is a marathon, not a sprint...'
                }
              }
            }
          })
        },
        position: [540, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Format Ebook Content',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Extract the structured ebook data from the AI agent output
const ebookData = $input.first().output;

// Format the complete ebook as a professional text document
let ebookContent = '';

// Add title
ebookContent += ebookData.title.toUpperCase() + '\\n';
ebookContent += '='.repeat(ebookData.title.length) + '\\n\\n';

// Add introduction
ebookContent += 'INTRODUCTION\\n';
ebookContent += '-'.repeat(12) + '\\n\\n';
ebookContent += ebookData.introduction + '\\n\\n\\n';

// Add all chapters
ebookData.chapters.forEach((chapter, index) => {
  ebookContent += chapter.title.toUpperCase() + '\\n';
  ebookContent += '-'.repeat(chapter.title.length) + '\\n\\n';
  ebookContent += chapter.content + '\\n\\n\\n';
});

// Add conclusion
ebookContent += 'CONCLUSION\\n';
ebookContent += '-'.repeat(10) + '\\n\\n';
ebookContent += ebookData.conclusion + '\\n\\n';

// Add footer
ebookContent += '\\n' + '='.repeat(50) + '\\n';
ebookContent += 'End of Ebook\\n';
ebookContent += '='.repeat(50) + '\\n';

// Return the formatted content with the title for the filename
return [{
  json: {
    title: ebookData.title,
    content: ebookContent,
    fileName: ebookData.title.replace(/[^a-zA-Z0-9 ]/g, '').replace(/\\s+/g, '_') + '.txt'
  }
}];`
        },
        position: [840, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.googleDrive',
      version: 3,
      config: {
        name: 'Upload to Google Drive',
        parameters: {
          resource: 'file',
          operation: 'createFromText',
          content: '={{ $json.content }}',
          name: '={{ $json.fileName }}',
          driveId: { __rl: true, mode: 'list', value: 'My Drive' },
          folderId: { __rl: true, mode: 'list', value: 'root', cachedResultName: '/ (Root folder)' },
          options: {}
        },
        credentials: {
          googleDriveOAuth2Api: newCredential('Google Drive OAuth2')
        },
        position: [1140, 300]
      }
    })
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true
  });