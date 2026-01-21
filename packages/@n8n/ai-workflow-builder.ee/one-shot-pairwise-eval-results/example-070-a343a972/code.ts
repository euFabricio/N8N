return workflow('ebook-creator-agent', 'Automated Ebook Creation Agent')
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
        name: 'Ebook Creation Agent',
        parameters: {
          text: `You are an expert ebook creator. Your task is to autonomously create a complete, professional ebook.

Follow these steps:
1. Choose ONE profitable ebook topic that is beginner-friendly and practical (e.g., productivity tips, healthy cooking basics, personal finance for beginners, simple home organization, etc.)
2. Create a compelling title for the ebook
3. Write a brief introduction (2-3 paragraphs)
4. Write 5 short chapters with actionable, practical content. Each chapter should be 3-4 paragraphs.
5. Write a conclusion (2 paragraphs)

IMPORTANT FORMATTING:
- Use clear markdown formatting
- Start with # for the title
- Use ## for chapter headings
- Keep language simple and beginner-friendly
- Make content actionable and practical
- Each chapter should provide real value

Return the complete ebook content in one response with proper markdown formatting.`,
          options: {
            systemMessage: 'You are a professional ebook writer who creates high-quality, beginner-friendly digital products. You write clearly, concisely, and provide actionable advice.'
          }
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
        name: 'Extract & Format Ebook',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Extract the ebook content from AI response
const aiResponse = $input.first().output;
const ebookContent = aiResponse || '';

// Extract title from the content (first # heading)
const titleMatch = ebookContent.match(/^#\\s+(.+)$/m);
const ebookTitle = titleMatch ? titleMatch[1].trim() : 'Untitled Ebook';

// Clean filename (remove special characters)
const cleanFileName = ebookTitle
  .replace(/[^a-zA-Z0-9\\s-]/g, '')
  .replace(/\\s+/g, '-')
  .toLowerCase();

// Add metadata header
const formattedContent = \`---
Title: \${ebookTitle}
Created: \${new Date().toISOString().split('T')[0]}
Format: Digital Ebook
---

\${ebookContent}

---
© \${new Date().getFullYear()} - All Rights Reserved
This ebook is ready for digital distribution.
\`;

return [
  {
    json: {
      title: ebookTitle,
      fileName: \`\${cleanFileName}.txt\`,
      content: formattedContent,
      wordCount: formattedContent.split(/\\s+/).length,
      createdDate: new Date().toISOString()
    }
  }
];`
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
          driveId: { mode: 'list', value: 'My Drive' },
          folderId: { mode: 'list', value: 'root', cachedResultName: '/ (Root folder)' },
          options: {
            mimeType: 'text/plain'
          }
        },
        credentials: {
          googleDriveOAuth2Api: newCredential('Google Drive')
        },
        position: [1140, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Success Summary',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Get the uploaded file info
const uploadedFile = $input.first();
const previousData = $('Extract & Format Ebook').first();

return [
  {
    json: {
      status: 'success',
      message: 'Ebook created and uploaded successfully!',
      ebookTitle: previousData.json.title,
      fileName: previousData.json.fileName,
      wordCount: previousData.json.wordCount,
      googleDriveFileId: uploadedFile.json.id,
      googleDriveLink: uploadedFile.json.webViewLink || 'Link not available',
      createdAt: previousData.json.createdDate,
      nextSteps: [
        'Download the file from Google Drive',
        'Convert to PDF or EPUB format if needed',
        'Add cover design',
        'Set up payment/distribution platform',
        'Market your ebook'
      ]
    }
  }
];`
        },
        position: [1440, 300]
      }
    })
  )
  .add(
    sticky(
      `## 📚 Automated Ebook Creator

**What this workflow does:**
1. AI Agent autonomously chooses a profitable topic
2. Generates complete ebook with title, intro, 5 chapters, conclusion
3. Formats content professionally with metadata
4. Uploads to Google Drive with proper filename

**Setup Required:**
- OpenAI API credentials (GPT-4)
- Google Drive OAuth2 credentials

**Output:**
Ready-to-sell ebook file in Google Drive`,
      {
        color: 5,
        position: [240, 80],
        width: 400,
        height: 180
      }
    )
  );