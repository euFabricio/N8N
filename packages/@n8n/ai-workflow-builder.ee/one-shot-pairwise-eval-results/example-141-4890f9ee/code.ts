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
1. Choose ONE profitable beginner-friendly topic (examples: productivity tips, healthy eating basics, starting a side hustle, time management, budgeting for beginners)
2. Create a compelling title
3. Write a brief introduction (2-3 paragraphs)
4. Write 5 short chapters with actionable, practical content (each chapter 3-4 paragraphs)
5. Write a conclusion (2 paragraphs)

Format your output as a complete ebook with clear sections. Use simple, beginner-friendly English. Make it practical and actionable.

IMPORTANT: Output the ENTIRE ebook content in one response, properly formatted with:
- Title at the top
- Introduction section
- Chapter 1-5 (with chapter titles)
- Conclusion section

Do NOT ask questions. Just create the complete ebook now.`,
          options: {
            systemMessage: 'You are an autonomous ebook creation assistant. Create complete, professional ebooks without asking for user input.'
          }
        },
        subnodes: {
          model: node({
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
          jsCode: `// Extract the ebook content from AI agent output
const items = $input.all();
const ebookContent = items[0].json.output || items[0].json.text || '';

// Extract title from the content (first line or heading)
let title = 'Untitled Ebook';
const lines = ebookContent.split('\\n');
for (const line of lines) {
  const trimmed = line.trim();
  if (trimmed && trimmed.length > 5) {
    // Remove markdown headers and clean up
    title = trimmed.replace(/^#+\\s*/, '').replace(/[*_]/g, '').trim();
    break;
  }
}

// Clean filename (remove special characters)
const filename = title
  .replace(/[^a-zA-Z0-9\\s-]/g, '')
  .replace(/\\s+/g, '_')
  .substring(0, 100) + '.txt';

// Format the complete ebook content
const formattedContent = \`========================================
\${title.toUpperCase()}
========================================

\${ebookContent}

========================================
End of Ebook
========================================

This ebook was created for digital product sales.
Ready for distribution and monetization.
\`;

return [
  {
    json: {
      title: title,
      filename: filename,
      content: formattedContent,
      wordCount: formattedContent.split(/\\s+/).length,
      createdAt: new Date().toISOString()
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
          name: '={{ $json.filename }}',
          driveId: { mode: 'list', value: 'My Drive' },
          folderId: { mode: 'list', value: 'root', cachedResultName: '/ (Root folder)' },
          options: {}
        },
        credentials: {
          googleDriveOAuth2Api: newCredential('Google Drive OAuth2')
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
          jsCode: `const items = $input.all();
const fileData = items[0].json;

return [
  {
    json: {
      status: 'SUCCESS',
      message: 'Ebook created and uploaded successfully!',
      ebookTitle: fileData.name || 'Ebook',
      googleDriveFileId: fileData.id,
      googleDriveLink: fileData.webViewLink || 'Check your Google Drive',
      nextSteps: [
        'Download the ebook from Google Drive',
        'Review and edit if needed',
        'Convert to PDF or EPUB format for selling',
        'Set up on your sales platform (Gumroad, Etsy, etc.)',
        'Create marketing materials',
        'Launch your digital product!'
      ],
      readyForSale: true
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
      `## 📚 Automated Ebook Creation Workflow\n\n**What this does:**\n1. AI Agent autonomously chooses a profitable topic\n2. Generates complete ebook (title, intro, 5 chapters, conclusion)\n3. Formats content professionally\n4. Uploads to Google Drive with proper filename\n5. Returns success summary with next steps\n\n**Setup Required:**\n- OpenAI API credentials (GPT-4)\n- Google Drive OAuth2 credentials\n\n**Output:**\nReady-to-sell ebook file in your Google Drive!`,
      {
        color: 5,
        position: [240, 80],
        width: 400,
        height: 180
      }
    )
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true
  });