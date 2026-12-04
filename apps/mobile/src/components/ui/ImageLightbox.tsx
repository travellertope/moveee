import React from "react";
import {
  Modal, View, Image, TouchableOpacity, StyleSheet, Dimensions,
  FlatList, Text, StatusBar,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, fonts, fontSize } from "../../theme";

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get("window");

interface Props {
  images: string[];
  initialIndex?: number;
  visible: boolean;
  onClose: () => void;
}

export default function ImageLightbox({ images, initialIndex = 0, visible, onClose }: Props) {
  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <StatusBar hidden />
      <View style={styles.backdrop}>
        {/* Top bar: close only */}
        <View style={styles.topBar}>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose} activeOpacity={0.85}>
            <Ionicons name="close" size={20} color={colors.ink} />
          </TouchableOpacity>
        </View>

        <FlatList
          data={images}
          keyExtractor={(uri, i) => `${uri}-${i}`}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={initialIndex}
          getItemLayout={(_, index) => ({ length: SCREEN_W, offset: SCREEN_W * index, index })}
          renderItem={({ item, index }) => (
            <View style={styles.slide}>
              <Image source={{ uri: item }} style={styles.image} resizeMode="contain" />
              {images.length > 1 && (
                <View style={styles.slideCounter}>
                  <Text style={styles.slideCounterText}>{index + 1} / {images.length}</Text>
                </View>
              )}
            </View>
          )}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "#000000" },

  topBar: {
    position: "absolute", top: 0, left: 0, right: 0,
    zIndex: 20, paddingTop: 56, paddingHorizontal: 16,
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
  },
  closeBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: colors.paper,
    justifyContent: "center", alignItems: "center",
  },
  slide: { width: SCREEN_W, height: SCREEN_H, justifyContent: "center" },
  image: { width: SCREEN_W, height: SCREEN_H },

  slideCounter: {
    position: "absolute", top: 72, right: 16,
    backgroundColor: "rgba(0,0,0,0.55)",
    borderRadius: 99,
    paddingHorizontal: 10, paddingVertical: 4,
  },
  slideCounterText: {
    fontFamily: fonts.monoBold, fontSize: 12, color: "#FFFFFF",
  },
});
