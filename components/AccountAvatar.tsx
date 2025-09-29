import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

interface AccountAvatarProps {
  email: string;
  name?: string;
  size?: number;
  fontSize?: number;
}

export const AccountAvatar: React.FC<AccountAvatarProps> = ({
  email,
  name,
  size = 40,
  fontSize = 16,
}) => {
  // Function to get initials from email or name
  const getInitials = (): string => {
    if (name && name.trim() !== '') {
      // Get initials from name (first letter of first two words)
      const words = name.trim().split(' ');
      if (words.length >= 2) {
        return (words[0][0] + words[1][0]).toUpperCase();
      }
      return words[0][0].toUpperCase();
    }

    // Fallback to first letter of email
    if (email && email.trim() !== '') {
      return email[0].toUpperCase();
    }

    return '?';
  };

  // Function to generate consistent color from email
  const getBackgroundColor = (): string => {
    const colors = [
      '#F44336', // Red
      '#E91E63', // Pink
      '#9C27B0', // Purple
      '#673AB7', // Deep Purple
      '#3F51B5', // Indigo
      '#2196F3', // Blue
      '#03A9F4', // Light Blue
      '#00BCD4', // Cyan
      '#009688', // Teal
      '#4CAF50', // Green
      '#8BC34A', // Light Green
      '#FF9800', // Orange
      '#FF5722', // Deep Orange
      '#795548', // Brown
      '#607D8B', // Blue Grey
    ];

    // Generate hash from email
    let hash = 0;
    const str = email || 'default';
    for (let i = 0; i < str.length; i++) {
      hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }

    const index = Math.abs(hash) % colors.length;
    return colors[index];
  };

  const initials = getInitials();
  const backgroundColor = getBackgroundColor();

  return (
    <View
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor,
        },
      ]}
    >
      <Text
        style={[
          styles.initials,
          {
            fontSize,
            lineHeight: size,
          },
        ]}
      >
        {initials}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  avatar: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  initials: {
    color: '#FFFFFF',
    fontWeight: '600',
    textAlign: 'center',
  },
});