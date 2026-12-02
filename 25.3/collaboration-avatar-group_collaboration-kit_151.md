issue: https://github.com/vaadin/collaboration-kit/issues/151
repo: vaadin/collaboration-kit
title: "PiT 25.3: CollaborationAvatarGroup resolves the engine during service destroy and fails"
labels: bug

---

### Description of the bug

On Vaadin 25.3, tearing down a service that has a `CollaborationAvatarGroup` attached fails:

```
java.lang.IllegalStateException: Cannot get the current CollaborationEngine instance when there is no current VaadinService instance.
	at com.vaadin.collaborationengine.CollaborationEngine.getInstance(CollaborationEngine.java:161)
	at com.vaadin.collaborationengine.CollaborationAvatarGroup.getCollaborationEngine(CollaborationAvatarGroup.java:306)
	at com.vaadin.collaborationengine.CollaborationAvatarGroup.userToAvatarGroupItem(CollaborationAvatarGroup.java:301)
	at com.vaadin.collaborationengine.CollaborationAvatarGroup.refreshItems(CollaborationAvatarGroup.java:284)
	at com.vaadin.collaborationengine.PresenceManager.removeRegistration(PresenceManager.java:256)
	at com.vaadin.collaborationengine.PresenceManager.resetEntries(PresenceManager.java:267)
	at com.vaadin.collaborationengine.PresenceManager.onConnectionDeactivate(PresenceManager.java:202)
	at com.vaadin.collaborationengine.TopicConnection.deactivate(TopicConnection.java:574)
	at com.vaadin.collaborationengine.TopicConnectionRegistration.remove(TopicConnectionRegistration.java:101)
	at com.vaadin.collaborationengine.CollaborationEngine.clearConnections(CollaborationEngine.java:299)
	at com.vaadin.collaborationengine.CollaborationEngine.lambda$configure$19d34419$1(CollaborationEngine.java:245)
	at com.vaadin.flow.server.VaadinServiceEventBus.notifyListener(VaadinServiceEventBus.java:272)
	at com.vaadin.flow.server.VaadinServiceEventBus.fireEvent(VaadinServiceEventBus.java:204)
```

As I read it, the engine's own service destroy listener captures the instance:

```java
vaadinService.addServiceDestroyListener(event -> {
    ce.active.set(false);
    ce.clearConnections();
    ...
});
```

but the cleanup it triggers ends in `CollaborationAvatarGroup`, which resolves the engine lazily through `ceSupplier.get()`, and that path reaches `CollaborationEngine.getInstance()`. `getInstance()` requires `VaadinService.getCurrent()`, which is not set while the service is being destroyed, so the cleanup throws.

I think the instance is already available in the listener, so the component would not need to resolve it again from the thread. That may be the smaller fix, but you know the code better than I do.

### Expected behavior

Deactivating a topic connection during service destroy completes without needing a current `VaadinService`.

### Versions

- Collaboration Engine 7.0.0, as pinned by Vaadin 25.3.0-beta1
- Fails with Vaadin 25.3.0-beta1 and 25.3-SNAPSHOT, passes with 25.2.x
- Flow routed the service listeners through `VaadinServiceEventBus` in vaadin/flow#25268, which is what the stack goes through. That change is what makes this path reachable, as far as I can tell

### Reproduction

I could not reproduce it locally, so I have no minimal steps to offer. It happens consistently in CI, in the PiT run for beta1:

- Run: https://github.com/vaadin/platform/actions/runs/33735199896, job `manolo/vaadin-showcase`, PROD/NEXT
- The test is a browserless multi user test that opens two windows on a view holding a `CollaborationAvatarGroup`, a `CollaborationMessageList` and a `CollaborationMessageInput`, and closes the application context at the end. The failure is at that close

I tried the same test locally six times, on macOS with 25.2.1, 25.3-SNAPSHOT and 25.3.0-beta1, with and without the production profile, and inside the PiT linux/amd64 container. It passes every time, so something about the CI environment is needed to hit it. The CI thread names (`pool-17-thread-N`) suggest many more engine instances had been created in that JVM than in my runs.
