const admin = require('firebase-admin');
const config = require('../config/config');

class FirebaseDatabase {
  constructor() {
    this.initializeFirebase();
    this.db = admin.firestore();
  }

  initializeFirebase() {
    try {
      // Check if Firebase has already been initialized
      if (!admin.apps.length) {
        const serviceAccount = config.getFirebaseConfig();
        
        admin.initializeApp({
          credential: admin.credential.cert(serviceAccount),
          projectId: config.FIREBASE_PROJECT_ID
        });
        
        console.log('Firebase Admin initialized successfully');
      }
    } catch (error) {
      console.error('Error initializing Firebase:', error);
      throw error;
    }
  }

  /**
   * Add document to a Firestore collection
   * @param {Object} data - Document data to insert
   * @param {string} collectionName - Name of the collection
   * @param {string} docId - Optional document ID, will auto-generate if not provided
   * @returns {Promise<string>} Document ID
   */
  async addDocument(data, collectionName, docId = null) {
    try {
      let docRef;
      
      if (docId) {
        docRef = this.db.collection(collectionName).doc(docId);
        await docRef.set(data);
      } else {
        docRef = await this.db.collection(collectionName).add(data);
      }
      
      console.log('Document added to ${collectionName} with ID:', docRef.id);
      return docRef.id;
    } catch (error) {
      console.error('Error adding document to ${collectionName}:', error);
      throw error;
    }
  }

  /**
   * Initialize channel document in Firestore
   * @param {string} channelId - Slack channel ID
   * @param {Array<string>} members - Array of member user IDs
   */
  async initChannel(channelId, members) {
    try {
      const channelData = {
        channelId: channelId,
        members: members,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      };
      
      await this.addDocument(channelData, 'channels', channelId);
      console.log('Channel ${channelId} initialized with members:', members);
    } catch (error) {
      console.error('Error initializing channel:', error);
      throw error;
    }
  }

  /**
   * Add member to channel if not already present
   * @param {string} channelId - Slack channel ID  
   * @param {string} memberId - User ID to add
   */
  async addMember(channelId, memberId) {
    try {
      const channelRef = this.db.collection('channels').doc(channelId);
      
      await channelRef.update({
        members: admin.firestore.FieldValue.arrayUnion(memberId),
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });
      
      console.log('Member ${memberId} added to channel ${channelId}');
    } catch (error) {
      if (error.code === 'not-found') {
        console.log('Channel ${channelId} not found, will be initialized');
        return false;
      }
      console.error('Error adding member to channel:', error);
      throw error;
    }
  }

  /**
   * Check if channel exists in Firestore
   * @param {string} channelId - Slack channel ID
   * @returns {Promise<boolean>} True if channel exists
   */
  async channelExists(channelId) {
    try {
      const doc = await this.db.collection('channels').doc(channelId).get();
      return doc.exists;
    } catch (error) {
      console.error('Error checking channel existence:', error);
      throw error;
    }
  }

  /**
   * Get all members of a channel
   * @param {string} channelId - Slack channel ID
   * @returns {Promise<Array<string>>} Array of member user IDs
   */
  async getChannelMembers(channelId) {
    try {
      const doc = await this.db.collection('channels').doc(channelId).get();
      
      if (doc.exists) {
        const data = doc.data();
        return data.members || [];
      }
      
      return [];
    } catch (error) {
      console.error('Error getting channel members:', error);
      throw error;
    }
  }

  /**
   * Find document in collection by query
   * @param {string} collectionName - Collection name
   * @param {Object} query - Query object (field: value pairs)
   * @returns {Promise<Object|null>} Document data or null
   */
  async findDocument(collectionName, query) {
    try {
      let queryRef = this.db.collection(collectionName);
      
      // Build query from object
      Object.entries(query).forEach(([field, value]) => {
        queryRef = queryRef.where(field, '==', value);
      });
      
      const snapshot = await queryRef.limit(1).get();
      
      if (snapshot.empty) {
        return null;
      }
      
      const doc = snapshot.docs[0];
      return {
        id: doc.id,
        ...doc.data()
      };
    } catch (error) {
      console.error('Error finding document in ${collectionName}:', error);
      throw error;
    }
  }

  /**
   * Update document in collection
   * @param {string} collectionName - Collection name
   * @param {string} docId - Document ID
   * @param {Object} updates - Updates to apply
   */
  async updateDocument(collectionName, docId, updates) {
    try {
      const docRef = this.db.collection(collectionName).doc(docId);
      
      await docRef.update({
        ...updates,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });
      
      console.log('Document ${docId} updated in ${collectionName}');
    } catch (error) {
      console.error('Error updating document in ${collectionName}:', error);
      throw error;
    }
  }

  /**
   * Initialize user document with OAuth token
   * @param {string} userId - User ID
   * @param {string} token - OAuth token JSON string
   */
  async initUserCollection(userId, token) {
    try {
      const userData = {
        userId: userId,
        token: token,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      };
      
      await this.addDocument(userData, 'users', userId);
      console.log('User ${userId} initialized with OAuth token');
    } catch (error) {
      console.error('Error initializing user collection:', error);
      throw error;
    }
  }

  /**
   * Check if user token exists
   * @param {string} userId - User ID
   * @returns {Promise<boolean>} True if user has token
   */
  async userTokenExists(userId) {
    try {
      const doc = await this.db.collection('users').doc(userId).get();
      return doc.exists && !!doc.data()?.token;
    } catch (error) {
      console.error('Error checking user token existence:', error);
      throw error;
    }
  }

  /**
   * Get user token
   * @param {string} userId - User ID
   * @returns {Promise<string|null>} OAuth token or null
   */
  async getUserToken(userId) {
    try {
      const doc = await this.db.collection('users').doc(userId).get();
      
      if (doc.exists) {
        const data = doc.data();
        return data.token || null;
      }
      
      return null;
    } catch (error) {
      console.error('Error getting user token:', error);
      throw error;
    }
  }

  /**
   * Update user token
   * @param {string} userId - User ID
   * @param {string} token - New OAuth token
   */
  async updateUserToken(userId, token) {
    try {
      await this.updateDocument('users', userId, { token });
      console.log('Token updated for user ${userId}');
    } catch (error) {
      console.error('Error updating user token:', error);
      throw error;
    }
  }
}

module.exports = FirebaseDatabase;