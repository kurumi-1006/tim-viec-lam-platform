package com.timkiemvieclam.helper;

import org.junit.Test;

import java.util.Arrays;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;

public class ProfilePageNavigatorTest {
    @Test public void backReturnsThroughActualProfilePageHistory() {
        ProfilePageNavigator navigator = new ProfilePageNavigator();
        navigator.navigateTo("profile");
        navigator.navigateTo("companies");

        assertEquals("profile", navigator.navigateBack());
        assertEquals("home", navigator.navigateBack());
        assertNull(navigator.navigateBack());
    }

    @Test public void externalPickerPauseDoesNotChangeCurrentPage() {
        ProfilePageNavigator navigator = new ProfilePageNavigator();
        navigator.navigateTo("profile");
        navigator.navigateTo("resumes");

        assertEquals("resumes", navigator.currentPage());
        assertEquals("profile", navigator.navigateBack());
    }

    @Test public void leavingAccountTabClearsNestedPageHistory() {
        ProfilePageNavigator navigator = new ProfilePageNavigator();
        navigator.navigateTo("profile");
        navigator.navigateTo("resumes");

        navigator.resetToHome();

        assertEquals("home", navigator.currentPage());
        assertNull(navigator.navigateBack());
    }

    @Test public void samePageDoesNotCreateAnExtraBackEntry() {
        ProfilePageNavigator navigator = new ProfilePageNavigator();
        navigator.navigateTo("profile");
        navigator.navigateTo("profile");

        assertEquals("home", navigator.navigateBack());
        assertNull(navigator.navigateBack());
    }

    @Test public void oldProfileViewsStateRestoresToAccountHome() {
        ProfilePageNavigator navigator = new ProfilePageNavigator();
        navigator.restoreState("views", new java.util.ArrayList<>(Arrays.asList("profile", "home")));

        assertEquals("home", navigator.currentPage());
        assertNull(navigator.navigateBack());
    }

    @Test public void oldProfileViewsHistoryEntryIsSkipped() {
        ProfilePageNavigator navigator = new ProfilePageNavigator();
        navigator.restoreState("profile", new java.util.ArrayList<>(Arrays.asList("home", "views")));

        assertEquals("profile", navigator.currentPage());
        assertEquals("home", navigator.navigateBack());
        assertNull(navigator.navigateBack());
    }
}
