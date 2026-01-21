return workflow('form-image-upload', 'Form Image Upload to Public URL')
  .add(trigger({
    type: 'n8n-nodes-base.formTrigger',
    version: 2.5,
    config: {
      name: 'Form Submission',
      parameters: {
        formTitle: 'Image Upload Form',
        formDescription: 'Upload an image to get a public URL',
        authentication: 'none',
        options: {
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
              name: 'submitterName',
              value: '={{ $json.field0 }}',
              type: 'string'
            },
            {
              id: '2',
              name: 'fileName',
              value: '={{ $json.field1.split("/").pop() }}',
              type: 'string'
            },
            {
              id: '3',
              name: 'publicUrl',
              value: '=https://{{ $("Upload to S3").json.bucketName }}.s3.amazonaws.com/{{ $("Upload to S3").json.fileName }}',
              type: 'string'
            },
            {
              id: '4',
              name: 'uploadedAt',
              value: '={{ $now.toISO() }}',
              type: 'string'
            }
          ]
        }
      },
      position: [840, 300]
    }
  }));