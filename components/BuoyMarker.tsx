import React from 'react';
import { Text, StyleSheet, TouchableOpacity } from 'react-native';

export default function BuoyMarker({ buoy, index, locationData, heading, currentScale, onPress }: any) {
  if (!locationData) return null;

  const lat1 = locationData.latitude;
  const lon1 = locationData.longitude;
  const angleRad = (heading * Math.PI) / 180;

  const dy = (buoy.lat - lat1) * 111320;
  const dx = (buoy.lon - lon1) * (111320 * Math.cos(lat1 * Math.PI / 180));

  const xRot = dx * Math.cos(angleRad) - dy * Math.sin(angleRad);
  const yRot = dx * Math.sin(angleRad) + dy * Math.cos(angleRad);

  return (
    <TouchableOpacity 
      activeOpacity={0.7} 
      onPress={onPress}
      // Íme a varázslat: 20-20 pixellel megnöveljük a kattintható zónát minden irányba!
      hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
      style={[styles.blueDot, { 
        left: '50%',
        top: '50%',
        marginLeft: -7, // Pontosítva a 14px szélesség felére
        marginTop: -7,  // Pontosítva a 14px magasság felére
        backgroundColor: buoy.placed ? 'black' : buoy.color, 
        transform: [
          { translateX: xRot * currentScale }, 
          { translateY: -yRot * currentScale }
        ] 
      }]}
    >
      <Text style={[styles.buoyNumber, { color: buoy.placed ? '#fff' : '#000' }]}>
        {index + 1}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  blueDot: { 
    width: 14, 
    height: 14, 
    borderRadius: 7, 
    position: 'absolute', 
    zIndex: 21, 
    elevation: 5, // Android kompatibilitás a kattintásokhoz
    borderWidth: 1, 
    borderColor: '#fff', 
    justifyContent: 'center', 
    alignItems: 'center' 
  },
  buoyNumber: { 
    fontSize: 8, 
    fontWeight: 'bold' 
  },
});