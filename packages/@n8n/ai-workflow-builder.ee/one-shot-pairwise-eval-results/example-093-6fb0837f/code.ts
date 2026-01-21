return workflow('ebook-creator-automated', 'Automated Ebook Creator')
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
        name: 'Ebook Content Generator',
        position: [540, 300],
        parameters: {
          text: `You are an expert ebook creator. Your task is to autonomously create a complete, professional ebook ready for sale as a digital product.

STEP 1: Choose ONE profitable ebook topic from these beginner-friendly niches:
- Personal finance basics (budgeting, saving, debt management)
- Productivity and time management
- Healthy eating for beginners
- Starting a side hustle
- Digital marketing basics
- Home organization
- Stress management and mindfulness
- Basic fitness and exercise

STEP 2: Generate a COMPLETE ebook with:
- A compelling title
- An engaging introduction (2-3 paragraphs)
- Exactly 5 short chapters with actionable, practical content (each chapter should be 3-4 paragraphs)
- A motivating conclusion (2 paragraphs)

IMPORTANT FORMATTING RULES:
- Write in clear, beginner-friendly English
- Make content actionable and practical
- Each chapter must have a clear title and useful tips
- Keep the tone encouraging and accessible
- Ensure the ebook is ready to sell as-is

Generate the complete ebook now. Do not ask questions - make all decisions autonomously.`,
          hasOutputParser: true
        },
        subnodes: {
          model: languageModel({
            type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
            version: 1.3,
            config: {
              name: 'OpenAI GPT-4',
              parameters: {
                model: 'gpt-4o',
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
              name: 'Structure Ebook Output',
              parameters: {
                jsonSchemaExample: {
                  title: 'The Complete Guide to Personal Finance for Beginners',
                  introduction: 'This is an engaging introduction that hooks the reader and explains what they will learn...',
                  chapters: [
                    {
                      chapterNumber: 1,
                      chapterTitle: 'Understanding Your Money Mindset',
                      content: 'This chapter explores the psychology of money and how your beliefs shape your financial decisions...'
                    },
                    {
                      chapterNumber: 2,
                      chapterTitle: 'Creating Your First Budget',
                      content: 'Learn the simple steps to create a budget that actually works for your lifestyle...'
                    },
                    {
                      chapterNumber: 3,
                      chapterTitle: 'Building an Emergency Fund',
                      content: 'Discover why an emergency fund is crucial and how to start building yours today...'
                    },
                    {
                      chapterNumber: 4,
                      chapterTitle: 'Tackling Debt Strategically',
                      content: 'Explore proven strategies for paying down debt and becoming debt-free...'
                    },
                    {
                      chapterNumber: 5,
                      chapterTitle: 'Starting Your Investment Journey',
                      content: 'Get started with investing basics and learn how to grow your wealth over time...'
                    }
                  ],
                  conclusion: 'This conclusion summarizes the key takeaways and motivates readers to take action on their financial journey...'
                }
              }
            }
          })
        }
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Format Ebook Content',
        position: [840, 300],
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Extract the structured ebook data from the AI agent
const ebookData = $input.first().output;

// Build the complete ebook text
let ebookText = '';

// Add title
ebookText += ebookData.title.toUpperCase() + '\\n';
ebookText += '='.repeat(ebookData.title.length) + '\\n\\n';

// Add introduction
ebookText += 'INTRODUCTION\\n';
ebookText += '-'.repeat(12) + '\\n\\n';
ebookText += ebookData.introduction + '\\n\\n\\n';

// Add chapters
for (const chapter of ebookData.chapters) {
  ebookText += 'CHAPTER ' + chapter.chapterNumber + ': ' + chapter.chapterTitle.toUpperCase() + '\\n';
  ebookText += '-'.repeat(50) + '\\n\\n';
  ebookText += chapter.content + '\\n\\n\\n';
}

// Add conclusion
ebookText += 'CONCLUSION\\n';
ebookText += '-'.repeat(10) + '\\n\\n';
ebookText += ebookData.conclusion + '\\n\\n';

// Add footer
ebookText += '\\n' + '='.repeat(50) + '\\n';
ebookText += 'Thank you for reading!\\n';
ebookText += '© ' + new Date().getFullYear() + '\\n';

// Return the formatted ebook with title for file naming
return [{
  json: {
    title: ebookData.title,
    content: ebookText,
    fileName: ebookData.title.replace(/[^a-z0-9]/gi, '_').toLowerCase() + '.txt'
  }
}];`
        }
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.googleDrive',
      version: 3,
      config: {
        name: 'Upload to Google Drive',
        position: [1140, 300],
        parameters: {
          resource: 'file',
          operation: 'createFromText',
          content: '={{ $json.content }}',
          name: '={{ $json.fileName }}',
          driveId: { mode: 'list', value: 'My Drive' },
          folderId: { mode: 'list', value: 'root', cachedResultName: '/ (Root folder)' },
          options: {}
        },
        credentials: {
          googleDriveOAuth2Api: newCredential('Google Drive OAuth2')
        }
      }
    })
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true
  });