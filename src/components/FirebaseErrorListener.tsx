'use client';

import { useState, useEffect } from 'react';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';
import { useToast } from '@/hooks/use-toast';

/**
 * An invisible component that listens for globally emitted 'permission-error' events.
 * It displays a toast for permission errors to prevent full-page crashes while 
 * maintaining developer visibility.
 */
export function FirebaseErrorListener() {
  const { toast } = useToast();

  useEffect(() => {
    const handleError = (error: FirestorePermissionError) => {
      // Show a non-intrusive toast instead of throwing a hard exception.
      // This prevents Next.js from showing the generic "Application Error" screen.
      toast({
        variant: "destructive",
        title: "Permission Denied",
        description: "You may not have authorization for this action. Please refresh if you are a draft participant.",
      });
      
      // Log for developer inspection in the browser console
      console.error('Firestore Permission Denied:', error);
    };

    errorEmitter.on('permission-error', handleError);

    return () => {
      errorEmitter.off('permission-error', handleError);
    };
  }, [toast]);

  return null;
}