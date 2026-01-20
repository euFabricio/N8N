return workflow('form-image-upload', 'Form Image Upload to Public URL')
  .add(trigger({
    type: 'n8n-nodes-base.formTrigger',
    version: 2.5,
    config: {
      name: 'Form Submission',
      parameters: {
        formTitle: 'Image Upload Form',
        formDescription: 'Upload an image to get a public URL',
        formFields: {
          values: [
            {
              fieldLabel: 'Your Name',
              fieldType: 'text',
              requiredField: true
            },
            {
              fieldLabel: 'Upload Image',
              fieldType: 'file',
              requiredField: true,
              acceptFileTypes: 'image/*'
            }
          ]
        },
        options: {
          respondWithOptions: {
            values: {
              respondWith: 'json',
              formSubmittedText: 'Thank you! Your image has been uploaded.'
            }
          }
        }
      },
      position: [240, 300]
    }
  }))
  .then(node({
    type: 'n8n-nodes-base.awsS3',
    version: 2,
    config: {
      name: 'Upload to S3',
      parameters: {
        resource: 'file',
        operation: 'upload',
        bucketName: placeholder('Your S3 bucket name'),
        fileName: '={{ $json.field1.split("/").pop() }}',
        binaryData: true,
        binaryPropertyName: 'field1',
        additionalFields: {
          acl: 'public-read'
        }
      },
      credentials: {
        aws: newCredential('AWS S3 Credentials')
      },
      position: [540, 300]
    }
  }))
  .then(node({
    type: 'n8n-nodes-base.code',
    version: 2,
    config: {
      name: 'Generate Public URL',
      parameters: {
        mode: 'runOnceForEachItem',
        jsCode: `// Extract S3 details from the upload response\nconst bucket = $input.item.json.bucket;\nconst key = $input.item.json.key;\nconst region = placeholder('Your AWS region (e.g., us-east-1)');\n\n// Generate the public URL\nconst publicUrl = \`https://\${bucket}.s3.\${region}.amazonaws.com/\${key}\`;\n\nreturn {\n  json: {\n    fileName: key,\n    publicUrl: publicUrl,\n    bucket: bucket,\n    uploadedAt: new Date().toISOString()\n  }\n};`
      },
      position: [840, 300]
    }
  }))
  .then(node({
    type: 'n8n-nodes-base.set',
    version: 3.4,
    config: {
      name: 'Format Response',
      parameters: {
        mode: 'manual',
        assignments: {
          assignments: [
            {
              id: '1',
              name: 'message',
              value: 'Image uploaded successfully',
              type: 'string'
            },
            {
              id: '2',
              name: 'imageUrl',
              value: '={{ $json.publicUrl }}',
              type: 'string'
            },
            {
              id: '3',
              name: 'fileName',
              value: '={{ $json.fileName }}',
              type: 'string'
            },
            {
              id: '4',
              name: 'uploadedAt',
              value: '={{ $json.uploadedAt }}',
              type: 'string'
            }
          ]
        }
      },
      position: [1140, 300]
    }
  }));