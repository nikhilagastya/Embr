import { memoryExtractionService } from '../services/memory/memoryExtractionService';
import { entityRecognitionService } from '../services/memory/entityRecognitionService';

/**
 * Test script for memory extraction
 * Run with: npx ts-node src/scripts/testMemoryExtraction.ts
 */

async function testMemoryExtraction() {
  console.log('🧪 Testing Memory Extraction Service\n');

  // Test user ID (replace with actual user ID from your database)
  const testUserId = 'test-user-id';

  // Test messages
  const testMessages = [
    {
      content: 'I like to cook and watch anime',
      role: 'user' as const,
      expectedFacts: ['hobby: cooking', 'hobby: watching anime'],
    },
    {
      content: 'I\'m a software engineer at Google in Mountain View',
      role: 'user' as const,
      expectedFacts: ['profession: software engineer', 'employer: Google'],
      expectedEntities: ['Google', 'Mountain View'],
    },
    {
      content: 'What are my hobbies?',
      role: 'user' as const,
      expectedFacts: [], // Should not extract from questions
    },
    {
      content: 'I prefer casual communication and brief responses',
      role: 'user' as const,
      expectedFacts: ['preference: casual communication', 'preference: brief responses'],
    },
  ];

  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  for (const [index, testMessage] of testMessages.entries()) {
    console.log(`\n📝 Test ${index + 1}: "${testMessage.content}"\n`);
    console.log('Expected facts:', testMessage.expectedFacts);
    if (testMessage.expectedEntities) {
      console.log('Expected entities:', testMessage.expectedEntities);
    }
    console.log('');

    try {
      // Extract facts
      const facts = await memoryExtractionService.extractFactsFromMessage(
        testUserId,
        testMessage.content,
        testMessage.role
      );

      console.log('✅ Extracted facts:');
      facts.forEach(fact => {
        console.log(`   - [${fact.category}] ${fact.key}: ${fact.value} (confidence: ${fact.confidence})`);
      });

      if (facts.length === 0) {
        console.log('   (no facts extracted)');
      }

      // Extract entities
      const entities = await entityRecognitionService.extractEntities(
        testUserId,
        testMessage.content,
        testMessage.role
      );

      if (entities.length > 0) {
        console.log('\n✅ Extracted entities:');
        entities.forEach(entity => {
          console.log(`   - [${entity.type}] ${entity.name} (confidence: ${entity.confidence})`);
        });
      }

      // Validate results
      const success = testMessage.expectedFacts.length === 0
        ? facts.length === 0
        : facts.length > 0;

      if (success) {
        console.log('\n✅ Test PASSED');
      } else {
        console.log('\n❌ Test FAILED - fact count mismatch');
      }

    } catch (error) {
      console.error('❌ Test FAILED with error:', error);
    }

    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  }

  // Test storage (optional - uncomment if you want to test actual DB storage)
  /*
  console.log('\n💾 Testing fact storage...\n');
  const sampleFact = {
    category: 'hobby' as const,
    key: 'test_hobby',
    value: 'testing fact storage',
    confidence: 0.99,
  };

  try {
    await memoryExtractionService.storeFacts(testUserId, [sampleFact]);
    console.log('✅ Storage test PASSED');

    // Retrieve facts
    const storedFacts = await memoryExtractionService.getUserFacts(testUserId);
    console.log('\n📊 All stored facts for user:');
    storedFacts.forEach(fact => {
      console.log(`   - [${fact.category}] ${fact.key}: ${fact.value}`);
    });
  } catch (error) {
    console.error('❌ Storage test FAILED:', error);
  }
  */

  console.log('\n✨ Memory extraction tests completed!\n');
}

// Run tests
testMemoryExtraction().catch(console.error);
